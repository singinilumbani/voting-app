import type { RequestHandler } from "msw";
import { http, HttpResponse } from "msw";
import { z } from "zod";
import {
  uploadSignatureSchema,
  type ActivityLog,
  type HostDto,
  type StationDto,
} from "@/lib/api/schemas";
import messages from "@/locales/en.json";
import {
  normalizeRosterRow,
  validateRosterRow,
} from "@/lib/shared/roster";
import { PASSWORD_POLICY } from "@/lib/shared";

let host: HostDto = {
  id: messages.mocks.hostId,
  username: messages.mocks.hostUsername,
  email: messages.mocks.hostEmail,
  accountType: "LONG_TERM",
  plan: "FREE",
  createdAt: messages.mocks.timestamp,
  purgeAt: null,
  lastLoginAt: messages.mocks.timestamp,
};

let mockSessionActive = true;
let mockStations: StationDto[] = [];
const mockStationActivity = new Map<
  string,
  ActivityLog["activity"]
>();
const mockRoster = new Map<
  string,
  {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    dispatchStatus: "NOT_SENT" | "QUEUED" | "SENT" | "FAILED";
    hasVoted: boolean;
  }[]
>();

function findMockStation(id: string): StationDto | undefined {
  return mockStations.find(
    (station) => station.id === id || station.stationId === id,
  );
}

function replaceMockStation(updated: StationDto): void {
  mockStations = mockStations.map((station) =>
    station.id === updated.id ? updated : station,
  );
}

function addMockStationActivity(
  stationId: string,
  eventType: ActivityLog["activity"][number]["eventType"],
): void {
  const entries = mockStationActivity.get(stationId) ?? [];
  mockStationActivity.set(stationId, [
    {
      id: crypto.randomUUID(),
      pollingStationId: stationId,
      actorUserId: host.id,
      eventType,
      createdAt: new Date().toISOString(),
    },
    ...entries,
  ]);
}

export const handlers: RequestHandler[] = [
  http.post("/api/v1/host/auth/signup", async ({ request }) => {
    const body = z
      .object({
        username: z.string().min(3).max(80),
        email: z.string().email(),
        accountType: z.enum(["TEMPORARY", "LONG_TERM"]),
        password: z
          .string()
          .min(PASSWORD_POLICY.minimumLength)
          .max(PASSWORD_POLICY.maximumLength),
        termsAccepted: z.literal(true),
      })
      .safeParse(await request.json());
    if (!body.success) {
      return HttpResponse.json(
        { error: { key: "errors.validation.failed" } },
        { status: 400 },
      );
    }
    host = {
      ...host,
      username: body.data.username,
      email: body.data.email,
      accountType: body.data.accountType,
    };
    mockSessionActive = true;
    return HttpResponse.json(
      { accountType: body.data.accountType },
      { status: 201 },
    );
  }),
  http.delete("/api/v1/host/stations/:stationId", ({ params }) => {
    const stationId = String(params.stationId);
    const station = findMockStation(stationId);
    if (!station) {
      return HttpResponse.json(
        { error: { key: "errors.station.not_found" } },
        { status: 404 },
      );
    }
    if (station.status.toUpperCase() !== "DRAFT") {
      return HttpResponse.json(
        { error: { key: "errors.station.delete_only_draft" } },
        { status: 409 },
      );
    }
    mockStations = mockStations.filter(
      (item) => item.id !== stationId && item.stationId !== stationId,
    );
    mockStationActivity.delete(stationId);
    mockRoster.delete(stationId);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post("/api/v1/host/auth/login", () => {
    mockSessionActive = true;
    return HttpResponse.json({ host });
  }),
  http.get("/api/v1/host/auth/me", () =>
    mockSessionActive
      ? HttpResponse.json({ host })
      : HttpResponse.json(
          { error: { key: "errors.auth.unauthorized" } },
          { status: 401 },
        ),
  ),
  http.post("/api/v1/host/auth/logout", () => {
    mockSessionActive = false;
    return new HttpResponse(null, { status: 204 });
  }),
  http.post("/api/v1/host/auth/forgot-password", () =>
    HttpResponse.json({
      messageKey: "status.host_auth.password_reset_if_exists",
    }),
  ),
  http.post("/api/v1/host/auth/reset-password", () =>
    HttpResponse.json({ messageKey: "status.host_auth.password_reset" }),
  ),
  http.get("/api/v1/host/auth/verify-email", () =>
    HttpResponse.json({ messageKey: "status.host_auth.email_verified" }),
  ),
  http.patch("/api/v1/host/auth/profile", async ({ request }) => {
    const body = z
      .object({
        username: z.string().min(3).max(80).optional(),
        email: z.string().email().optional(),
      })
      .safeParse(await request.json());
    if (!body.success) {
      return HttpResponse.json(
        { error: { key: "errors.validation.failed" } },
        { status: 400 },
      );
    }
    host = { ...host, ...body.data };
    return HttpResponse.json({ host, verificationRequired: false });
  }),
  http.post("/api/v1/host/auth/change-password", () =>
    HttpResponse.json({ messageKey: "status.host_auth.password_changed" }),
  ),
  http.post("/api/v1/host/auth/change-tier", async ({ request }) => {
    const body = z
      .object({
        accountType: z.enum(["TEMPORARY", "LONG_TERM"]),
        confirm: z.literal("DELETE").optional(),
      })
      .safeParse(await request.json());
    if (!body.success) {
      return HttpResponse.json(
        { error: { key: "errors.validation.failed" } },
        { status: 400 },
      );
    }
    if (
      host.accountType === "LONG_TERM" &&
      body.data.accountType === "TEMPORARY" &&
      body.data.confirm !== "DELETE"
    ) {
      return HttpResponse.json(
        {
          error: {
            key: "errors.host_auth.tier_downgrade_confirmation_required",
          },
        },
        { status: 400 },
      );
    }
    host = { ...host, accountType: body.data.accountType };
    return HttpResponse.json({ host });
  }),
  http.post("/api/v1/host/auth/export-data", () =>
    HttpResponse.json({
      host,
      stations: [],
      registeredVoters: [],
      deviceRecords: [],
      castVotes: [],
      activityLog: [],
      payments: [],
    }),
  ),
  http.delete("/api/v1/host/auth/account", () => {
    mockSessionActive = false;
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("/api/v1/host/stations", ({ request }) => {
    const url = new URL(request.url);
    const filter = url.searchParams.get("filter");
    const search = url.searchParams.get("search")?.toLocaleLowerCase() ?? "";
    const stations = mockStations.filter((station) => {
      if (!station.name.toLocaleLowerCase().includes(search)) return false;
      if (filter === "Scheduled") return station.scheduled === true;
      if (filter === "Active") {
        return station.status.toUpperCase() === "OPEN";
      }
      if (filter === "Past") {
        return ["CLOSED", "ARCHIVED", "CANCELLED"].includes(
          station.status.toUpperCase(),
        );
      }
      return true;
    });
    return HttpResponse.json({ stations });
  }),
  http.post("/api/v1/host/stations", async ({ request }) => {
    const body = z
      .object({
        name: z.string().min(1),
        description: z.string().nullable().optional(),
        mode: z.enum(["PUBLIC_POLL", "CLOSED_VOTE"]),
        resultsVisibility: z.enum(["IMMEDIATE", "CONCEALED"]).optional(),
        allowAbstain: z.boolean(),
      })
      .safeParse(await request.json());
    if (!body.success) {
      return HttpResponse.json(
        { error: { key: "errors.validation.failed" } },
        { status: 400 },
      );
    }
    const id = crypto.randomUUID();
    const station: StationDto = {
      id,
      stationId: id,
      publicId: crypto.randomUUID(),
      ...body.data,
      status: "DRAFT",
      voteStartsAt: null,
      voteEndsAt: null,
      ballotsCast: 0,
      categories: [],
    };
    mockStations = [...mockStations, station];
    return HttpResponse.json({ station }, { status: 201 });
  }),
  http.get("/api/v1/host/stations/:stationId", ({ params }) => {
    const station = findMockStation(String(params.stationId));
    return station
      ? HttpResponse.json({ station })
      : HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
  }),
  http.get(
    "/api/v1/host/stations/:stationId/analytics/snapshot",
    ({ params }) => {
      const station = findMockStation(String(params.stationId));
      if (!station) {
        return HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
      }
      const status = station.status.toUpperCase();
      const state = status === "OPEN"
        ? "LIVE"
        : ["CLOSED", "ARCHIVED"].includes(status)
          ? "FINAL"
          : "WAITING";
      const now = new Date();
      const ballotsCast = station.ballotsCast ?? 0;
      const stationId =
        station.id ?? station.stationId ?? String(params.stationId);
      const roster = mockRoster.get(stationId) ?? [];
      const restrictedSummary =
        station.mode === "CLOSED_VOTE"
          ? {
              rosterSize: roster.length,
              turnoutPercent:
                roster.length > 0 ? (ballotsCast / roster.length) * 100 : 0,
              invitationCounts: {
                sent: roster.filter((member) => member.dispatchStatus === "SENT")
                  .length,
                queued: roster.filter(
                  (member) => member.dispatchStatus === "QUEUED",
                ).length,
                failed: roster.filter(
                  (member) => member.dispatchStatus === "FAILED",
                ).length,
                notSent: roster.filter(
                  (member) => member.dispatchStatus === "NOT_SENT",
                ).length,
              },
            }
          : {
              rosterSize: null,
              turnoutPercent: null,
              invitationCounts: null,
            };
      return HttpResponse.json({
        stationId,
        stationName: station.name,
        stationMode: station.mode,
        status: station.status,
        state,
        ballotsCast,
        ...restrictedSummary,
        possibleDuplicates: 0,
        timeRemainingSeconds:
          state === "LIVE" && station.voteEndsAt
            ? Math.max(
                0,
                Math.floor(
                  (Date.parse(station.voteEndsAt) - now.getTime()) / 1_000,
                ),
              )
            : null,
        categories: (station.categories ?? []).map((category) => ({
          categoryId: category.id,
          title: category.title,
          candidates: (category.candidates ?? []).map((candidate) => ({
            candidateId: candidate.id,
            name: candidate.name,
            publicId: candidate.cloudinaryPublicId ?? null,
            count: 0,
            percentage: 0,
            isLeader: false,
            isTie: false,
          })),
          abstainCount: 0,
          abstainPercent: 0,
          abstentions: 0,
        })),
        abstentions: 0,
        lastUpdated: now.toISOString(),
      });
    },
  ),
  http.get("/api/v1/host/stations/:stationId/analytics/audit", ({ params }) =>
    findMockStation(String(params.stationId))
      ? HttpResponse.json({ events: [], limit: 500 })
      : HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        ),
  ),
  http.get(
    "/api/v1/host/stations/:stationId/analytics/export.csv",
    ({ params }) =>
      findMockStation(String(params.stationId))
        ? new HttpResponse(
            "category,candidate,votes,percentage,is_leader,is_tie\n",
            { headers: { "Content-Type": "text/csv" } },
          )
        : HttpResponse.json(
            { error: { key: "errors.station.not_found" } },
            { status: 404 },
          ),
  ),
  http.patch(
    "/api/v1/host/stations/:stationId",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({
          name: z.string().min(1).optional(),
          description: z.string().nullable().optional(),
          resultsVisibility: z.enum(["IMMEDIATE", "CONCEALED"]).optional(),
          allowAbstain: z.boolean().optional(),
        })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          {
            error: {
              key: station
                ? "errors.validation.failed"
                : "errors.station.not_found",
            },
          },
          { status: station ? 400 : 404 },
        );
      }
      const updated = { ...station, ...body.data };
      replaceMockStation(updated);
      return HttpResponse.json({ station: updated });
    },
  ),
  http.post(
    "/api/v1/host/stations/:stationId/categories",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({ title: z.string().min(1) })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          {
            error: {
              key: station
                ? "errors.validation.failed"
                : "errors.station.not_found",
            },
          },
          { status: station ? 400 : 404 },
        );
      }
      const category = {
        id: crypto.randomUUID(),
        title: body.data.title,
        candidates: [],
      };
      const updated = {
        ...station,
        categories: [...(station.categories ?? []), category],
      };
      replaceMockStation(updated);
      return HttpResponse.json({ category }, { status: 201 });
    },
  ),
  http.patch(
    "/api/v1/host/stations/:stationId/categories/:categoryId",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const categoryId = String(params.categoryId);
      const body = z
        .object({ title: z.string().min(1) })
        .safeParse(await request.json());
      const category = station?.categories?.find(
        (item) => item.id === categoryId,
      );
      if (!station || !category || !body.success) {
        return HttpResponse.json(
          { error: { key: "errors.station.category_not_found" } },
          { status: 404 },
        );
      }
      const updatedCategory = { ...category, title: body.data.title };
      replaceMockStation({
        ...station,
        categories: station.categories?.map((item) =>
          item.id === categoryId ? updatedCategory : item,
        ),
      });
      return HttpResponse.json({ category: updatedCategory });
    },
  ),
  http.put(
    "/api/v1/host/stations/:stationId/categories/order",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({ categoryIds: z.array(z.string()) })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const categories = body.data.categoryIds
        .map((id) => station.categories?.find((item) => item.id === id))
        .filter((category) => category !== undefined);
      if (categories.length !== (station.categories?.length ?? 0)) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      replaceMockStation({ ...station, categories });
      return HttpResponse.json({ categories });
    },
  ),
  http.delete(
    "/api/v1/host/stations/:stationId/categories/:categoryId",
    ({ params }) => {
      const station = findMockStation(String(params.stationId));
      if (!station) return new HttpResponse(null, { status: 404 });
      replaceMockStation({
        ...station,
        categories: station.categories?.filter(
          (category) => category.id !== String(params.categoryId),
        ),
      });
      return new HttpResponse(null, { status: 204 });
    },
  ),
  http.post(
    "/api/v1/host/stations/:stationId/categories/:categoryId/candidates",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const categoryId = String(params.categoryId);
      const body = z
        .object({
          name: z.string().min(1),
          stagingPublicId: z.string().min(1).optional(),
        })
        .safeParse(await request.json());
      const category = station?.categories?.find(
        (item) => item.id === categoryId,
      );
      if (!station || !category || !body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const candidate = {
        id: crypto.randomUUID(),
        name: body.data.name,
        ...(body.data.stagingPublicId
          ? { cloudinaryPublicId: body.data.stagingPublicId }
          : {}),
      };
      addMockStationActivity(String(params.stationId), "CANDIDATE_ADDED");
      replaceMockStation({
        ...station,
        categories: station.categories?.map((item) =>
          item.id === categoryId
            ? { ...item, candidates: [...(item.candidates ?? []), candidate] }
            : item,
        ),
      });
      return HttpResponse.json({ candidate }, { status: 201 });
    },
  ),
  http.patch(
    "/api/v1/host/stations/:stationId/candidates/:candidateId",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const candidateId = String(params.candidateId);
      const body = z
        .object({
          name: z.string().min(1).optional(),
          stagingPublicId: z.string().min(1).optional(),
        })
        .safeParse(await request.json());
      const existingCandidate = station?.categories
        ?.flatMap((category) => category.candidates ?? [])
        .find((candidate) => candidate.id === candidateId);
      if (!station || !body.success || !existingCandidate) {
        return HttpResponse.json(
          { error: { key: "errors.station.candidate_not_found" } },
          { status: 404 },
        );
      }
      const updatedCandidate = {
        ...existingCandidate,
        ...(body.data.name ? { name: body.data.name } : {}),
        ...(body.data.stagingPublicId
          ? { cloudinaryPublicId: body.data.stagingPublicId }
          : {}),
      };
      addMockStationActivity(String(params.stationId), "CANDIDATE_EDITED");
      const categories = station.categories?.map((category) => ({
        ...category,
        candidates: category.candidates?.map((candidate) =>
          candidate.id === candidateId ? updatedCandidate : candidate,
        ),
      }));
      replaceMockStation({ ...station, categories });
      return HttpResponse.json({ candidate: updatedCandidate });
    },
  ),
  http.delete(
    "/api/v1/host/stations/:stationId/candidates/:candidateId",
    ({ params }) => {
      const station = findMockStation(String(params.stationId));
      if (!station) return new HttpResponse(null, { status: 404 });
      const candidateId = String(params.candidateId);
      replaceMockStation({
        ...station,
        categories: station.categories?.map((category) => ({
          ...category,
          candidates: category.candidates?.filter(
            (candidate) => candidate.id !== candidateId,
          ),
        })),
      });
      return new HttpResponse(null, { status: 204 });
    },
  ),
  http.post("/api/v1/host/stations/:stationId/uploads/sign", async ({ params, request }) => {
    if (!findMockStation(String(params.stationId))) {
      return HttpResponse.json(
        { error: { key: "errors.station.not_found" } },
        { status: 404 },
      );
    }
    const body = z
      .object({
        kind: z.enum(["candidate_photo", "host_branding"]),
        candidateUuid: z.string().optional(),
        draftSessionId: z.string().min(1),
      })
      .safeParse(await request.json());
    if (!body.success) {
      return HttpResponse.json(
        { error: { key: "errors.validation.failed" } },
        { status: 400 },
      );
    }
    const publicId =
      body.data.kind === "host_branding"
        ? `dev/staging/mock-host/mock-draft/logo`
        : `dev/staging/mock-host/mock-draft/${body.data.candidateUuid ?? "candidate"}`;
    const assetFolder = `voting-app/${publicId.slice(0, publicId.lastIndexOf("/"))}/`;
    return HttpResponse.json(uploadSignatureSchema.parse({
      kind: body.data.kind,
      cloudName: "demo",
      apiKey: "mock-api-key",
      timestamp: 1_800_000_000,
      signature: "mock-signature",
      publicId,
      assetFolder,
      uploadPreset:
        body.data.kind === "host_branding"
          ? "host_branding_signed"
          : "candidate_photo_signed",
      overwrite: true,
      tags: "account_type,station_id",
      allowedFormats: "jpg,png,webp",
      maxBytes: 2 * 1024 * 1024,
      constraints: { maxBytes: 2 * 1024 * 1024 },
    }));
  }),
  http.put(
    "/api/v1/host/stations/:stationId/logo",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({ stagingPublicId: z.string().min(1) })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          { error: { key: station ? "errors.validation.failed" : "errors.station.not_found" } },
          { status: station ? 400 : 404 },
        );
      }
      const updated = {
        ...station,
        logoPublicId: body.data.stagingPublicId,
      };
      replaceMockStation(updated);
      return HttpResponse.json({ station: updated });
    },
  ),
  http.put(
    "/api/v1/host/stations/:stationId/voting-config",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({
          startMode: z.enum(["NOW", "SCHEDULED"]),
          startsAt: z.string().datetime().optional(),
          durationMinutes: z.number().int().min(15).max(1_440).optional(),
        })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const updated = {
        ...station,
        scheduled: body.data.startMode === "SCHEDULED",
        voteStartsAt: body.data.startsAt ?? null,
        votingDurationMinutes: body.data.durationMinutes ?? 720,
      };
      replaceMockStation(updated);
      return HttpResponse.json({ station: updated });
    },
  ),
  http.post("/api/v1/host/stations/:stationId/launch", ({ params }) => {
    const station = findMockStation(String(params.stationId));
    if (!station) {
      return HttpResponse.json(
        { error: { key: "errors.station.not_found" } },
        { status: 404 },
      );
    }
    const publicId = station.publicId;
    const updated = {
      ...station,
      status: "OPEN",
    };
    replaceMockStation(updated);
    return HttpResponse.json({
      station: updated,
      publicId,
      shareLink: `http://localhost:3000/s/${publicId}`,
    });
  }),
  http.get("/api/v1/host/stations/:stationId/activity-log", ({ params }) =>
    HttpResponse.json({
      activity: mockStationActivity.get(String(params.stationId)) ?? [],
    }),
  ),
  http.post(
    "/api/v1/host/stations/:stationId/start-voting",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({ confirm: z.literal(true).optional() })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const stationId = String(params.stationId);
      const members = mockRoster.get(stationId) ?? [];
      const pendingCount = members.filter(
        (member) => member.dispatchStatus !== "SENT",
      ).length;
      if (!body.data.confirm) {
        return HttpResponse.json({
          requiresConfirmation: true,
          warningKey: "warnings.station.pending_invitations",
          pendingCount,
          unsentCount: pendingCount,
        });
      }
      const updated = { ...station, status: "OPEN" };
      replaceMockStation(updated);
      return HttpResponse.json({
        requiresConfirmation: false,
        station: updated,
      });
    },
  ),
  http.post(
    "/api/v1/host/stations/:stationId/cancel",
    async ({ params, request }) => {
      const station = findMockStation(String(params.stationId));
      const body = z
        .object({ confirm: z.literal("CANCEL").optional() })
        .safeParse(await request.json());
      if (!station || !body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      if (station.status === "OPEN" && body.data.confirm !== "CANCEL") {
        return HttpResponse.json(
          { error: { key: "errors.station.cancel_confirmation_required" } },
          { status: 409 },
        );
      }
      const updated = { ...station, status: "CANCELLED" };
      replaceMockStation(updated);
      return HttpResponse.json({ station: updated });
    },
  ),
  http.get(
    "/api/v1/host/stations/:stationId/roster",
    ({ params, request }) => {
      const stationId = String(params.stationId);
      const station = findMockStation(stationId);
      if (!station) {
        return HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
      }
      const url = new URL(request.url);
      const search = url.searchParams.get("search")?.toLowerCase() ?? "";
      const dispatchStatus = url.searchParams.get("dispatchStatus");
      const hasVoted = url.searchParams.get("hasVoted");
      const page = Number(url.searchParams.get("page") ?? 1);
      const pageSize = Math.min(
        200,
        Math.max(1, Number(url.searchParams.get("pageSize") ?? 50)),
      );
      const all = mockRoster.get(stationId) ?? [];
      const filtered = all.filter((member) => {
        const matchesSearch =
          !search ||
          `${member.firstName} ${member.lastName} ${member.email}`
            .toLowerCase()
            .includes(search);
        const matchesStatus =
          !dispatchStatus || member.dispatchStatus === dispatchStatus;
        const matchesVoted =
          hasVoted === null ||
          member.hasVoted === (hasVoted.toLowerCase() === "true");
        return matchesSearch && matchesStatus && matchesVoted;
      });
      const counts = {
        total: all.length,
        notSent: all.filter((member) => member.dispatchStatus === "NOT_SENT").length,
        queued: all.filter((member) => member.dispatchStatus === "QUEUED").length,
        sent: all.filter((member) => member.dispatchStatus === "SENT").length,
        failed: all.filter((member) => member.dispatchStatus === "FAILED").length,
        voted: all.filter((member) => member.hasVoted).length,
      };
      const start = (page - 1) * pageSize;
      return HttpResponse.json({
        members: filtered.slice(start, start + pageSize),
        counts,
        total: filtered.length,
        page,
        pageSize,
      });
    },
  ),
  http.post(
    "/api/v1/host/stations/:stationId/roster/import",
    async ({ params, request }) => {
      const stationId = String(params.stationId);
      const station = findMockStation(stationId);
      if (!station) {
        return HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
      }
      if (station.status !== "DRAFT") {
        return HttpResponse.json(
          { error: { key: "errors.roster.locked" } },
          { status: 403 },
        );
      }
      const body = z
        .object({
          rows: z.array(
            z.object({
              firstName: z.string(),
              lastName: z.string(),
              email: z.string(),
            }),
          ).max(500),
        })
        .safeParse(await request.json());
      if (!body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const existing = mockRoster.get(stationId) ?? [];
      const invalid: { index: number; errors: string[] }[] = [];
      const normalizedRows = body.data.rows.map((row) => ({
        validation: validateRosterRow(row),
        row: normalizeRosterRow(row),
      }));
      const counts = new Map<string, number>();
      for (const result of normalizedRows) {
        const email = result.row.email;
        if (email) counts.set(email, (counts.get(email) ?? 0) + 1);
      }
      const storedRows = normalizedRows.flatMap((result, index) => {
        const email = result.row.email;
        const errors: string[] = [...result.validation.errors];
        if (
          existing.some(
            (member) => member.email.toLowerCase() === email,
          )
        ) {
          errors.push("DUPLICATE_EXISTING");
        }
        if ((counts.get(email) ?? 0) > 1) errors.push("DUPLICATE_EMAIL");
        if (errors.length > 0) {
          invalid.push({ index, errors });
          return [];
        }
        return [{
          id: crypto.randomUUID(),
          ...result.row,
          dispatchStatus: "NOT_SENT" as const,
          hasVoted: false,
        }];
      });
      mockRoster.set(stationId, [...existing, ...storedRows]);
      return HttpResponse.json({
        stored: storedRows.length,
        invalid,
      });
    },
  ),
  http.post(
    "/api/v1/host/stations/:stationId/roster/members",
    async ({ params, request }) => {
      const stationId = String(params.stationId);
      const station = findMockStation(stationId);
      if (!station) {
        return HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
      }
      if (station.status !== "DRAFT") {
        return HttpResponse.json(
          { error: { key: "errors.roster.locked" } },
          { status: 403 },
        );
      }
      const body = z
        .object({ firstName: z.string(), lastName: z.string(), email: z.string() })
        .safeParse(await request.json());
      if (!body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const validation = validateRosterRow(body.data);
      if (!validation.ok || !validation.value) {
        return HttpResponse.json(
          { error: { key: "errors.roster.validation" } },
          { status: 400 },
        );
      }
      if (
        (mockRoster.get(stationId) ?? []).some(
          (existing) => existing.email.toLowerCase() === validation.value?.email,
        )
      ) {
        return HttpResponse.json(
          { error: { key: "errors.roster.duplicateExisting" } },
          { status: 409 },
        );
      }
      const member = {
        id: crypto.randomUUID(),
        ...validation.value,
        dispatchStatus: "NOT_SENT" as const,
        hasVoted: false,
      };
      mockRoster.set(stationId, [...(mockRoster.get(stationId) ?? []), member]);
      return HttpResponse.json({ member }, { status: 201 });
    },
  ),
  http.patch(
    "/api/v1/host/stations/:stationId/roster/members/:memberId",
    async ({ params, request }) => {
      const stationId = String(params.stationId);
      const station = findMockStation(stationId);
      if (!station) {
        return HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
      }
      if (station.status !== "DRAFT") {
        return HttpResponse.json(
          { error: { key: "errors.roster.locked" } },
          { status: 403 },
        );
      }
      const body = z
        .object({ firstName: z.string(), lastName: z.string(), email: z.string() })
        .safeParse(await request.json());
      if (!body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const memberId = String(params.memberId);
      const members = mockRoster.get(stationId) ?? [];
      const updated = members.find((member) => member.id === memberId);
      if (!updated) {
        return HttpResponse.json(
          { error: { key: "errors.roster.memberNotFound" } },
          { status: 404 },
        );
      }
      const validation = validateRosterRow(body.data);
      if (!validation.ok || !validation.value) {
        return HttpResponse.json(
          { error: { key: "errors.roster.validation" } },
          { status: 400 },
        );
      }
      if (
        members.some(
          (member) =>
            member.id !== memberId &&
            member.email.toLowerCase() === validation.value?.email,
        )
      ) {
        return HttpResponse.json(
          { error: { key: "errors.roster.duplicateExisting" } },
          { status: 409 },
        );
      }
      const result = { ...updated, ...validation.value };
      mockRoster.set(
        stationId,
        members.map((member) => (member.id === memberId ? result : member)),
      );
      return HttpResponse.json({ member: result });
    },
  ),
  http.delete(
    "/api/v1/host/stations/:stationId/roster/members/:memberId",
    ({ params }) => {
      const stationId = String(params.stationId);
      const station = findMockStation(stationId);
      if (!station) {
        return HttpResponse.json(
          { error: { key: "errors.station.not_found" } },
          { status: 404 },
        );
      }
      if (station.status !== "DRAFT") {
        return HttpResponse.json(
          { error: { key: "errors.roster.locked" } },
          { status: 403 },
        );
      }
      const memberId = String(params.memberId);
      mockRoster.set(
        stationId,
        (mockRoster.get(stationId) ?? []).filter((member) => member.id !== memberId),
      );
      return new HttpResponse(null, { status: 204 });
    },
  ),
  http.get(
    "/api/v1/host/stations/:stationId/roster/export.csv",
    () =>
      HttpResponse.text(
        "first_name,last_name,email,dispatch_status,has_voted\n",
        { headers: { "Content-Type": "text/csv" } },
      ),
  ),
  http.post(
    "/api/v1/host/stations/:stationId/invitations/dispatch",
    ({ params }) => {
      const stationId = String(params.stationId);
      const members = mockRoster.get(stationId) ?? [];
      const updated = members.map((member) =>
        member.dispatchStatus === "NOT_SENT" || member.dispatchStatus === "FAILED"
          ? { ...member, dispatchStatus: "QUEUED" as const }
          : member,
      );
      mockRoster.set(stationId, updated);
      const counts = {
        notSent: 0,
        queued: updated.filter((member) => member.dispatchStatus === "QUEUED").length,
        sent: updated.filter((member) => member.dispatchStatus === "SENT").length,
        failed: updated.filter((member) => member.dispatchStatus === "FAILED").length,
      };
      return HttpResponse.json({ ...counts, queuePending: counts.queued > 0 });
    },
  ),
  http.get(
    "/api/v1/host/stations/:stationId/invitations/status",
    ({ params }) => {
      const stationId = String(params.stationId);
      const members = mockRoster.get(stationId) ?? [];
      const queued = members.filter((member) => member.dispatchStatus === "QUEUED").length;
      const status = {
        counts: {
          total: members.length,
          notSent: members.filter((member) => member.dispatchStatus === "NOT_SENT").length,
          queued,
          sent: members.filter((member) => member.dispatchStatus === "SENT").length,
          failed: members.filter((member) => member.dispatchStatus === "FAILED").length,
        },
        queuePending: queued > 0,
        estimatedDailyCapacity: 600,
      };
      return HttpResponse.json(status);
    },
  ),
  http.post(
    "/api/v1/host/stations/:stationId/roster/members/:memberId/resend",
    ({ params }) => {
      const stationId = String(params.stationId);
      const memberId = String(params.memberId);
      const members = mockRoster.get(stationId) ?? [];
      const member = members.find((item) => item.id === memberId);
      if (!member) {
        return HttpResponse.json(
          { error: { key: "errors.dispatch.memberNotFound" } },
          { status: 404 },
        );
      }
      const updated = members.map((item) =>
        item.id === memberId ? { ...item, dispatchStatus: "QUEUED" as const } : item,
      );
      mockRoster.set(stationId, updated);
      return HttpResponse.json({ memberId, status: "QUEUED" });
    },
  ),
  http.post("https://api.cloudinary.com/v1_1/:cloudName/image/upload", () =>
    HttpResponse.json({
      public_id: "dev/staging/mock-host/mock-draft/mock-image",
    }),
  ),
  http.get("/api/v1/public/stations/:publicId", ({ params }) =>
    {
      const station = mockStations.find(
        (item) => item.publicId === String(params.publicId),
      );
      if (station) {
        return HttpResponse.json({
          station: {
            publicId: station.publicId,
            name: station.name,
            mode: station.mode,
            status: station.status,
            voteStartsAt: station.voteStartsAt ?? null,
            voteEndsAt: station.voteEndsAt ?? null,
            allowAbstain: station.allowAbstain,
            resultsVisibility: station.resultsVisibility,
            categories: station.categories ?? [],
          },
        });
      }
      return HttpResponse.json({
        station: {
          publicId: String(params.publicId),
          name: messages.mocks.stationName,
          mode: "PUBLIC_POLL",
          status: "OPEN",
          voteStartsAt: messages.mocks.timestamp,
          voteEndsAt: messages.mocks.nextDayTimestamp,
          allowAbstain: false,
          resultsVisibility: "IMMEDIATE",
          categories: [],
        },
      });
    },
  ),
  http.post(
    "/api/v1/public/stations/:publicId/vote/enter",
    async ({ params, request }) => {
      const body = z
        .object({
          email: z.string().trim().email().max(254),
          token: z.string().min(1),
        })
        .safeParse(await request.json());
      if (!body.success) {
        return HttpResponse.json(
          { error: { key: "errors.validation.failed" } },
          { status: 400 },
        );
      }
      const email = body.data.email.toLowerCase();
      if (body.data.token !== "K7QM2XD94HNP") {
        return HttpResponse.json(
          { error: { key: "errors.vote.invalidCredentials" } },
          { status: 401 },
        );
      }
      if (email === "locked@example.test") {
        return HttpResponse.json(
          {
            error: {
              key: "errors.vote.tokenLocked",
              params: { waitMinutes: 15 },
            },
          },
          { status: 423 },
        );
      }
      if (email === "already-voted@example.test") {
        return HttpResponse.json(
          { error: { key: "errors.vote.alreadyVoted" } },
          { status: 409 },
        );
      }
      if (email === "missing@example.test") {
        return HttpResponse.json(
          { error: { key: "errors.vote.invalidCredentials" } },
          { status: 401 },
        );
      }
      const station = mockStations.find(
        (item) => item.publicId === String(params.publicId),
      );
      if (
        station &&
        (station.mode !== "CLOSED_VOTE" || station.status !== "OPEN")
      ) {
        return HttpResponse.json(
          { error: { key: "errors.vote.not_open" } },
          { status: 409 },
        );
      }
      return HttpResponse.json({
        alreadyVoted: false,
        ballotSession: "mock-ballot-session",
        expiresAt: "2099-11-24T22:00:00.000Z",
        ballot: station?.categories?.map((category) => ({
          id: category.id,
          title: category.title,
          candidates: (category.candidates ?? []).map((candidate) => ({
            id: candidate.id,
            name: candidate.name,
            cloudinaryPublicId:
              candidate.cloudinaryPublicId ??
              candidate.cloudinary_public_id ??
              null,
            imageUrl: null,
          })),
        })) ?? [
          {
            id: "00000000-0000-4000-8000-000000000101",
            title: "Chairperson",
            candidates: [
              {
                id: "00000000-0000-4000-8000-000000000102",
                name: "Candidate",
                cloudinaryPublicId: null,
                imageUrl: null,
              },
            ],
          },
        ],
      });
    },
  ),
  http.post(
    "/api/v1/public/stations/:publicId/vote/submit",
    () =>
      HttpResponse.json({
        confirmation: "status.vote.submitted",
        resultsAccessToken: "mock-results-access",
      }),
  ),
  http.get(
    "/api/v1/public/stations/:publicId/results",
    () =>
      HttpResponse.json([
        {
          id: "chair",
          title: "Chairperson",
          candidates: [],
          results: [],
        },
      ]),
  ),
];
