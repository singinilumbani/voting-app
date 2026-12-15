import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResultsCategory } from "./page";

describe("ResultsCategory", () => {
  it("renders an abstention row from API count and percentage", () => {
    render(
      <ResultsCategory
        category={{
          id: "category-1",
          title: "Chairperson",
          candidates: [{ id: "candidate-1", name: "Candidate One" }],
          results: [
            {
              candidateId: "candidate-1",
              count: 2,
              percentage: 66.7,
              isLeader: true,
              isTie: false,
            },
          ],
          abstainCount: 1,
          abstainPercent: 33.3,
        }}
      />,
    );

    expect(screen.getByText("Abstain")).toBeInTheDocument();
    expect(screen.getByText("33.3% (1 votes)")).toBeInTheDocument();
  });

  it("uses API leader and tie flags instead of deriving ties", () => {
    render(
      <ResultsCategory
        category={{
          id: "category-1",
          title: "Chairperson",
          candidates: [{ id: "candidate-1", name: "Candidate One" }],
          results: [
            {
              candidateId: "candidate-1",
              count: 1,
              percentage: 50,
              isLeader: false,
              isTie: false,
            },
          ],
          abstainCount: 1,
          abstainPercent: 50,
        }}
      />,
    );

    expect(screen.queryByText("LEADER")).not.toBeInTheDocument();
    expect(screen.queryByText("Tie")).not.toBeInTheDocument();
    expect(screen.getAllByText("50.0% (1 votes)")).toHaveLength(2);
  });
});
