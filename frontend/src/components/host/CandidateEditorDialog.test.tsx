import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CandidateEditorDialog } from "./CandidateEditorDialog";

function renderDialog(categoryTitle = "Chairperson") {
  return render(
    <CandidateEditorDialog
      open
      stationId="station-1"
      draftSessionId="draft-1"
      categoryTitle={categoryTitle}
      editing={false}
      name=""
      stagingPublicId={null}
      busy={false}
      uploading={false}
      onNameChange={vi.fn()}
      onStagingPublicIdChange={vi.fn()}
      onUploadStateChange={vi.fn()}
      onClose={vi.fn()}
      onSave={vi.fn()}
    />,
  );
}

describe("CandidateEditorDialog", () => {
  it("shows the parent category as a prominent subtitle", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Add candidate" });
    const category = within(dialog).getByText("Category: Chairperson");

    expect(category.tagName).toBe("STRONG");
    expect(category.closest(".ui-dialog__subtitle")).not.toBeNull();
  });

  it("styles the category subtitle larger and bolder than body copy", () => {
    const css = readFileSync(
      resolve(process.cwd(), "src/styles/globals.css"),
      "utf8",
    );
    const rule =
      css.match(/\.ui-dialog__subtitle\s*\{([^}]*)\}/)?.[1] ?? "";

    expect(rule).toMatch(/font-weight:\s*700/);
    expect(rule).toMatch(/font-size:\s*1\.125rem/);
    expect(rule).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("renders the dedicated blue upload button with an upload icon", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Add candidate" });
    const upload = within(dialog).getByRole("button", {
      name: "Choose candidate image",
    });

    expect(upload).toHaveAttribute("type", "button");
    expect(upload).toHaveClass("ui-upload-trigger");
    const icon = upload.querySelector(".material-symbols-outlined");
    expect(icon).toHaveTextContent("upload");
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("wraps long category names without truncating them", () => {
    const longName =
      "Chairperson of the Community Welfare and Development Committee";
    renderDialog(longName);

    expect(screen.getByText(`Category: ${longName}`)).toBeInTheDocument();
  });
});
