import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResultsCategory } from "./page";

describe("ResultsCategory", () => {
  it("renders an abstention result row when the API includes abstentions", () => {
    render(
      <ResultsCategory
        category={{
          id: "category-1",
          title: "Chairperson",
          candidates: [{ id: "candidate-1", name: "Candidate One" }],
          results: [{ candidateId: "candidate-1", count: 2 }],
          abstentions: 1,
        }}
      />,
    );

    expect(screen.getByText("Abstain")).toBeInTheDocument();
    expect(screen.getByText("33.3% (1 votes)")).toBeInTheDocument();
  });

  it("supports abstention counts returned as a result row", () => {
    render(
      <ResultsCategory
        category={{
          id: "category-1",
          title: "Chairperson",
          candidates: [{ id: "candidate-1", name: "Candidate One" }],
          results: [
            { candidateId: "candidate-1", count: 1 },
            { candidateId: "ABSTAIN", count: 1 },
          ],
        }}
      />,
    );

    expect(screen.getByText("Abstain")).toBeInTheDocument();
    expect(screen.getAllByText("50.0% (1 votes)")).toHaveLength(2);
  });
});
