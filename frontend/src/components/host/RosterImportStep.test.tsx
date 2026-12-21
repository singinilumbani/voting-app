import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stationsApi } from "@/lib/api/stations";
import { RosterImportStep } from "./RosterImportStep";

afterEach(() => {
  vi.restoreAllMocks();
});

function rosterFile(rows: number): File {
  const csv = [
    "First Name,Last Name,Email Address",
    ...Array.from(
      { length: rows },
      (_, index) => `Member${index},Example,member${index}@example.com`,
    ),
  ].join("\n");
  return new File([csv], "members.csv", { type: "text/csv" });
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

describe("RosterImportStep", () => {
  it("sanitizes formula-prefixed names before preview and import", async () => {
    const importRoster = vi
      .spyOn(stationsApi, "importRoster")
      .mockResolvedValue({ stored: 5, invalid: [] });
    const unsafeNames = [
      "=SUM(1,1)",
      "++=cmd|' /C calc'!A0",
      "@evil",
      "-1+2",
      "\t=1+1",
    ];
    const csv = [
      "First Name,Last Name,Email Address",
      ...unsafeNames.map(
        (name, index) =>
          `${csvCell(name)},Example,member${index}@example.com`,
      ),
    ].join("\n");
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: {
        files: [new File([csv], "formula-prefixes.csv", { type: "text/csv" })],
      },
    });

    const table = await screen.findByRole("table", { name: "Roster validation" });
    const firstNames = await within(table).findAllByRole("textbox", {
      name: "First Name",
    });
    expect(firstNames.map((input) => (input as HTMLInputElement).value)).toEqual([
      "SUM(1,1)",
      "cmd|' /C calc'!A0",
      "evil",
      "1+2",
      "1+1",
    ]);
    expect(
      firstNames.some((input) => /^[=+\-@\t\r]/.test((input as HTMLInputElement).value)),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Import valid rows" }));

    await waitFor(() => expect(importRoster).toHaveBeenCalledOnce());
    const submitted = importRoster.mock.calls[0]?.[1] ?? [];
    expect(submitted.map((row) => row.firstName)).toEqual([
      "SUM(1,1)",
      "cmd|' /C calc'!A0",
      "evil",
      "1+2",
      "1+1",
    ]);
    expect(
      submitted.some((row) => /^[=+\-@\t\r]/.test(row.firstName)),
    ).toBe(false);
  });

  it("marks names emptied by formula stripping invalid with translated copy", async () => {
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: {
        files: [
          new File(
            ["First Name,Last Name,Email Address\n===,Example,member@example.com"],
            "empty-name.csv",
            { type: "text/csv" },
          ),
        ],
      },
    });

    expect(await screen.findByText("First name is required.")).toBeInTheDocument();
    expect(screen.queryByText(/roster\.reason(?:\.|\b)/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import valid rows" })).toBeDisabled();
    expect(screen.getByRole("row", { name: /First name is required/ })).toHaveClass(
      "roster-row--invalid",
    );
    const firstName = within(
      screen.getByRole("table", { name: "Roster validation" }),
    ).getByRole("textbox", { name: "First Name" });
    expect(firstName).toHaveValue("");
    expect(firstName).toHaveAttribute("aria-invalid", "true");
  });

  it("strips formula prefixes entered in the preview and individual form", async () => {
    const addMember = vi
      .spyOn(stationsApi, "addRosterMember")
      .mockResolvedValue({
        member: {
          id: "member-1",
          firstName: "SUM(1,1)",
          lastName: "Example",
          email: "member@example.com",
          dispatchStatus: "NOT_SENT",
          hasVoted: false,
        },
      });
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: {
        files: [rosterFile(1)],
      },
    });
    const previewName = await within(
      await screen.findByRole("table", { name: "Roster validation" }),
    ).findByRole("textbox", { name: "First Name" });
    fireEvent.change(previewName, { target: { value: "=SUM(1,1)" } });
    expect(previewName).toHaveValue("SUM(1,1)");

    const firstNames = screen.getAllByRole("textbox", { name: "First Name" });
    const individualName = firstNames[1];
    if (!individualName) throw new Error("Individual name field is missing.");
    fireEvent.change(individualName, { target: { value: "++=SUM(1,1)" } });
    const lastNames = screen.getAllByRole("textbox", { name: "Last Name" });
    const individualLastName = lastNames[1];
    if (!individualLastName)
      throw new Error("Individual last name field is missing.");
    fireEvent.change(individualLastName, { target: { value: "Example" } });
    const emails = screen.getAllByRole("textbox", { name: "Email Address" });
    const individualEmail = emails[1];
    if (!individualEmail) throw new Error("Individual email field is missing.");
    fireEvent.change(individualEmail, { target: { value: "member@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Individual Member" }));

    await waitFor(() =>
      expect(addMember).toHaveBeenCalledWith("station-1", {
        firstName: "SUM(1,1)",
        lastName: "Example",
        email: "member@example.com",
      }),
    );
  });

  it("edits duplicate rows and submits normalized JSON in chunks of at most 500", async () => {
    const importRoster = vi
      .spyOn(stationsApi, "importRoster")
      .mockResolvedValueOnce({ stored: 500, invalid: [] })
      .mockResolvedValueOnce({
        stored: 0,
        invalid: [{ index: 0, errors: ["DUPLICATE_EXISTING"] }],
      });
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: {
        files: [
          new File(
            [
              "First Name,Last Name,Email Address\n Mary  Jane ,Phiri, MARY@EXAMPLE.COM \nMartha,Phiri,mary@example.com",
            ],
            "duplicates.csv",
            { type: "text/csv" },
          ),
        ],
      },
    });

    expect(await screen.findByText("0 valid, 2 invalid, 2 duplicates")).toBeInTheDocument();
    const emails = screen.getAllByRole("textbox", { name: "Email Address" });
    const secondEmail = emails[1];
    expect(secondEmail).toBeDefined();
    if (secondEmail) {
      fireEvent.change(secondEmail, {
        target: { value: "martha@example.com" },
      });
    }
    expect(await screen.findByText("2 valid, 0 invalid, 0 duplicates")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: { files: [rosterFile(501)] },
    });
    expect(await screen.findByText("501 valid, 0 invalid, 0 duplicates")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Import valid rows" }));

    await waitFor(() => expect(importRoster).toHaveBeenCalledTimes(2));
    expect(importRoster).toHaveBeenNthCalledWith(
      1,
      "station-1",
      expect.arrayContaining([
        { firstName: "Member0", lastName: "Example", email: "member0@example.com" },
      ]),
    );
    expect(importRoster.mock.calls[0]?.[1]).toHaveLength(500);
    expect(importRoster.mock.calls[1]?.[1]).toHaveLength(1);
    expect(
      await screen.findByText("Chunk 2: 0 imported, 1 rejected."),
    ).toBeInTheDocument();
    expect(screen.getByText("This email is already in the roster")).toBeInTheDocument();
  });

  it("adds a manually entered member using the shared normalized row", async () => {
    const addMember = vi
      .spyOn(stationsApi, "addRosterMember")
      .mockResolvedValue({
        member: {
          id: "member-1",
          firstName: "Mary Jane",
          lastName: "Phiri",
          email: "mary@example.com",
          dispatchStatus: "NOT_SENT",
          hasVoted: false,
        },
      });
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByRole("textbox", { name: "First Name" }), {
      target: { value: " Mary   Jane " },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Last Name" }), {
      target: { value: "Phiri" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Email Address" }), {
      target: { value: " MARY@EXAMPLE.COM " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Individual Member" }));

    await waitFor(() =>
      expect(addMember).toHaveBeenCalledWith("station-1", {
        firstName: "Mary Jane",
        lastName: "Phiri",
        email: "mary@example.com",
      }),
    );
  });

  it("translates every roster validation reason and safely falls back for unknown server codes", async () => {
    vi.spyOn(stationsApi, "importRoster").mockResolvedValue({
      stored: 0,
      invalid: [
        {
          index: 0,
          errors: [
            "DUPLICATE_EXISTING",
            "DUPLICATE_IN_BATCH",
            "UNRECOGNIZED_IMPORT_CODE",
          ],
        },
      ],
    });
    const longName = "A".repeat(101);
    const csv = [
      "First Name,Last Name,Email Address",
      ",Missing email,",
      "Missing last,,missinglast@example.com",
      "Invalid,Email,not-an-email",
      `${longName},Long,long@example.com`,
      "Duplicate,One,duplicate@example.com",
      "Duplicate,Two,duplicate@example.com",
      "Server,Only,server@example.com",
    ].join("\n");
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: {
        files: [new File([csv], "validation.csv", { type: "text/csv" })],
      },
    });

    expect(await screen.findByText(/First name is required\./)).toBeInTheDocument();
    expect(screen.getByText("Last name is required.")).toBeInTheDocument();
    expect(screen.getByText(/Email address is required\./)).toBeInTheDocument();
    expect(screen.getByText("Invalid email address format")).toBeInTheDocument();
    expect(screen.getByText("Names must be 100 characters or fewer.")).toBeInTheDocument();
    expect(
      screen.getAllByText(
        "This email appears more than once in the uploaded file.",
      ),
    ).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Import valid rows" }));

    expect(
      await screen.findByText(/This email is already in the roster/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/This email appears more than once in the uploaded file\./),
    ).toHaveLength(3);
    expect(
      screen.getByText(/The server could not accept this row\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/roster\.reason(?:\.|\b)/)).not.toBeInTheDocument();
  });

  it("shows a translated missing-column error instead of a silent zero-row summary", async () => {
    render(<RosterImportStep stationId="station-1" />);
    fireEvent.change(screen.getByLabelText("Upload roster CSV or XLSX"), {
      target: {
        files: [
          new File(["Name,Phone\nMary,0999"], "unrecognized.csv", {
            type: "text/csv",
          }),
        ],
      },
    });

    expect(
      await screen.findByText(
        "Could not find required columns: First Name, Last Name, Email (or Email Address).",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/errors\.roster/)).not.toBeInTheDocument();
  });

  it("confirms a manual add and refreshes the saved roster preview", async () => {
    const member = {
      id: "member-1",
      firstName: "Manual",
      lastName: "Member",
      email: "manual-r10@example.test",
      dispatchStatus: "NOT_SENT" as const,
      hasVoted: false,
    };
    const emptyRoster = {
      members: [],
      counts: {
        total: 0,
        notSent: 0,
        queued: 0,
        sent: 0,
        failed: 0,
        voted: 0,
      },
      total: 0,
      page: 1,
      pageSize: 5,
    };
    const roster = vi
      .spyOn(stationsApi, "roster")
      .mockResolvedValueOnce(emptyRoster)
      .mockResolvedValueOnce({
        ...emptyRoster,
        members: [member],
        counts: { ...emptyRoster.counts, total: 1, notSent: 1 },
        total: 1,
      });
    const addMember = vi
      .spyOn(stationsApi, "addRosterMember")
      .mockResolvedValue({ member });

    render(<RosterImportStep stationId="station-1" />);
    expect(await screen.findByText("No members saved yet.")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "First Name" }), {
      target: { value: "Manual" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Last Name" }), {
      target: { value: "Member" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Email Address" }), {
      target: { value: "manual-r10@example.test" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Add Individual Member" }),
    );

    expect(
      await screen.findByText("Added manual-r10@example.test to the roster."),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("table", { name: "Saved roster members" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("manual-r10@example.test").length).toBeGreaterThan(
      0,
    );
    expect(addMember).toHaveBeenCalledWith("station-1", {
      firstName: "Manual",
      lastName: "Member",
      email: "manual-r10@example.test",
    });
    expect(roster).toHaveBeenCalledTimes(2);
  });
});
