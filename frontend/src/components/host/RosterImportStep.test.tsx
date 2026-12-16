import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

describe("RosterImportStep", () => {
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
});
