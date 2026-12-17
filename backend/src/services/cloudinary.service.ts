import type { AppConfig } from '../config/env.js';
import type { Logger } from '../core/logger.js';

export interface CloudinarySignature {
  kind: 'candidate_photo' | 'host_branding';
  publicId: string;
  assetFolder: string;
  uploadPreset: 'candidate_photo_signed' | 'host_branding_signed';
  overwrite: boolean;
  tags: string;
  allowedFormats: string;
  timestamp: number;
  signature: string;
  maxBytes: number;
  constraints: { maxBytes: number };
  cloudName: string;
  apiKey: string;
}

export class CloudinaryService {
  constructor(
    private readonly config: Pick<
      AppConfig,
      | 'cloudinaryCloudName'
      | 'cloudinaryApiKey'
      | 'cloudinaryApiSecret'
      | 'cloudinaryUploadFolder'
      | 'cloudinaryEnvPrefix'
    >,
    private readonly logger: Logger,
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => Date = () => new Date()
  ) {}

  stagingPrefix(hostId: string, draftSessionId: string): string {
    return `${this.config.cloudinaryEnvPrefix}/staging/${hostId}/${draftSessionId}/`;
  }

  assertOwnsStagingPublicId(hostId: string, draftSessionId: string, publicId: string): boolean {
    return publicId.startsWith(this.stagingPrefix(hostId, draftSessionId));
  }

  assertOwnsHostStagingPublicId(hostId: string, publicId: string): boolean {
    const prefix = `${this.config.cloudinaryEnvPrefix}/staging/${hostId}/`;
    return publicId.startsWith(prefix);
  }

  async signUpload(input: {
    kind: 'candidate_photo' | 'host_branding';
    hostId: string;
    stationId: string;
    draftSessionId: string;
    candidateUuid?: string;
  }): Promise<CloudinarySignature> {
    if (!this.config.cloudinaryCloudName ||
        !this.config.cloudinaryApiKey ||
        !this.config.cloudinaryApiSecret) {
      throw new CloudinaryError('errors.cloudinary.not_configured');
    }
    if (input.kind === 'candidate_photo' && !input.candidateUuid) {
      throw new CloudinaryError('errors.cloudinary.candidate_uuid_required');
    }

    const leaf = input.kind === 'candidate_photo'
      ? input.candidateUuid!
      : 'logo';
    const stagingPrefix = this.stagingPrefix(input.hostId, input.draftSessionId);
    const publicId = `${stagingPrefix}${leaf}`;
    const assetFolder = `${this.config.cloudinaryUploadFolder}/${stagingPrefix}`;
    const timestamp = Math.floor(this.now().getTime() / 1000);
    const uploadPreset =
      input.kind === 'candidate_photo' ? 'candidate_photo_signed' : 'host_branding_signed';
    const parameters: Record<string, string | number | boolean> = {
      allowed_formats: 'jpg,png,webp',
      asset_folder: assetFolder,
      overwrite: true,
      public_id: publicId,
      tags: 'account_type,station_id',
      timestamp,
      upload_preset: uploadPreset
    };
    const signature = await this.sha1Hex(
      Object.entries(parameters)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, value]) => `${key}=${value}`)
        .join('&') + this.config.cloudinaryApiSecret
    );

    return {
      kind: input.kind,
      publicId,
      assetFolder,
      uploadPreset,
      overwrite: true,
      tags: 'account_type,station_id',
      allowedFormats: 'jpg,png,webp',
      timestamp,
      signature,
      maxBytes: 2_097_152,
      constraints: { maxBytes: 2_097_152 },
      cloudName: this.config.cloudinaryCloudName,
      apiKey: this.config.cloudinaryApiKey
    };
  }

  async rename(fromPublicId: string, toPublicId: string): Promise<string> {
    const credentials = this.credentials();
    const timestamp = Math.floor(this.now().getTime() / 1000);
    const parameters: Record<string, string | number> = {
      from_public_id: fromPublicId,
      to_public_id: toPublicId,
      overwrite: 1,
      timestamp
    };
    const signature = await this.sha1Hex(
      Object.entries(parameters)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, value]) => `${key}=${value}`)
        .join('&') + this.config.cloudinaryApiSecret!
    );
    const body = new URLSearchParams();
    for (const [key, value] of Object.entries(parameters)) body.set(key, String(value));
    body.set('api_key', this.config.cloudinaryApiKey!);
    body.set('signature', signature);
    let response: Response;
    try {
      response = await this.fetcher(
        `https://api.cloudinary.com/v1_1/${credentials.cloudName}/image/rename`,
        { method: 'POST', body }
      );
    } catch {
      throw new CloudinaryError('errors.cloudinary.rename_failed');
    }
    if (!response.ok) throw new CloudinaryError('errors.cloudinary.rename_failed');
    const data = await response.json() as { public_id?: string };
    if (!data.public_id) throw new CloudinaryError('errors.cloudinary.rename_failed');
    return data.public_id;
  }

  async purgeStagingOlderThan(maxAgeMs = 48 * 60 * 60 * 1000, batchSize = 100): Promise<number> {
    const credentials = this.credentials();
    const prefix = `${this.config.cloudinaryEnvPrefix}/staging/`;
    let nextCursor: string | undefined;
    let deleted = 0;
    do {
      const url = new URL(
        `https://api.cloudinary.com/v1_1/${credentials.cloudName}/resources/image/upload`
      );
      url.searchParams.set('prefix', prefix);
      url.searchParams.set('max_results', String(Math.min(batchSize, 500)));
      if (nextCursor) url.searchParams.set('next_cursor', nextCursor);
      let response: Response;
      try {
        response = await this.adminFetch(url, 'GET');
      } catch {
        this.logFailure('errors.cloudinary.staging_purge_failed');
        return deleted;
      }
      if (!response.ok) {
        this.logFailure('errors.cloudinary.staging_purge_failed');
        return deleted;
      }
      const data = await response.json() as {
        resources?: Array<{ public_id: string; created_at?: string }>;
        next_cursor?: string;
      };
      const cutoff = this.now().getTime() - maxAgeMs;
      const oldIds = (data.resources ?? [])
        .filter((resource) =>
          resource.created_at &&
          new Date(resource.created_at).getTime() < cutoff
        )
        .map((resource) => resource.public_id)
        .slice(0, batchSize);
      if (oldIds.length > 0) {
        const body = new URLSearchParams();
        oldIds.forEach((publicId) => body.append('public_ids[]', publicId));
        body.set('invalidate', 'true');
        let deleteResponse: Response;
        try {
          deleteResponse = await this.adminFetch(
            new URL(`https://api.cloudinary.com/v1_1/${credentials.cloudName}/resources/image/upload`),
            'DELETE',
            body
          );
        } catch {
          this.logFailure('errors.cloudinary.staging_purge_failed');
          return deleted;
        }
        if (!deleteResponse.ok) {
          this.logFailure('errors.cloudinary.staging_purge_failed');
          return deleted;
        }
        deleted += oldIds.length;
      }
      nextCursor = data.next_cursor;
    } while (nextCursor);
    return deleted;
  }

  async deleteElectionAssets(hostId: string, stationId: string): Promise<boolean> {
    const credentials = this.credentials();
    const prefix = `${this.config.cloudinaryEnvPrefix}/elections/${hostId}/${stationId}/`;
    const folder = `${this.config.cloudinaryUploadFolder}/${prefix}`;
    const body = new URLSearchParams();
    body.set('prefix', prefix);
    body.set('invalidate', 'true');
    let nextCursor: string | undefined;
    try {
      do {
        if (nextCursor) body.set('next_cursor', nextCursor);
        const response = await this.adminFetch(
          new URL(`https://api.cloudinary.com/v1_1/${credentials.cloudName}/resources/image/upload`),
          'DELETE',
          body
        );
        if (!response.ok) throw new CloudinaryError('errors.cloudinary.prefix_purge_failed');
        const data = await response.json() as { next_cursor?: string };
        nextCursor = data.next_cursor;
      } while (nextCursor);
      const folderResponse = await this.adminFetch(
        new URL(`https://api.cloudinary.com/v1_1/${credentials.cloudName}/folders/${folder}`),
        'DELETE'
      );
      if (!folderResponse.ok) throw new CloudinaryError('errors.cloudinary.folder_purge_failed');
      return true;
    } catch {
      this.logFailure('errors.cloudinary.prefix_purge_failed');
      return false;
    }
  }

  private credentials(): { cloudName: string; apiKey: string; apiSecret: string } {
    if (!this.config.cloudinaryCloudName ||
        !this.config.cloudinaryApiKey ||
        !this.config.cloudinaryApiSecret) {
      throw new CloudinaryError('errors.cloudinary.not_configured');
    }
    return {
      cloudName: this.config.cloudinaryCloudName,
      apiKey: this.config.cloudinaryApiKey,
      apiSecret: this.config.cloudinaryApiSecret
    };
  }

  private async adminFetch(url: URL, method: 'GET' | 'DELETE', body?: URLSearchParams): Promise<Response> {
    const credentials = this.credentials();
    const auth = btoa(`${credentials.apiKey}:${credentials.apiSecret}`);
    return this.fetcher(url.toString(), {
      method,
      headers: {
        authorization: `Basic ${auth}`,
        ...(body ? { 'content-type': 'application/x-www-form-urlencoded' } : {})
      },
      ...(body ? { body } : {})
    });
  }

  private logFailure(messageKey: string): void {
    this.logger.error({ event: 'cloudinary.purge.failed', messageKey });
  }

  private async sha1Hex(value: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
  }
}

export class CloudinaryError extends Error {
  constructor(public readonly messageKey: string) {
    super(messageKey);
    this.name = 'CloudinaryError';
  }
}
