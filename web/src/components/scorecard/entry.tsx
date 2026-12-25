// Study tier: PLUMBING
//
// The one script on the page "How accurate is it?": fetches the results of the checks and lists
// them, failures included.
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { fetchSource } from "../../lib/data";
import { parseScorecard, type Scorecard } from "./scorecard";
import "./scorecard.css";

function Scores() {
  const [card, setCard] = useState<Scorecard | "failed" | null>(null);
  useEffect(() => {
    fetchSource("/data/").json("scorecard.json", 64 * 1024).then(parseScorecard).then(setCard, () => setCard("failed"));
  }, []);
  if (card === null) return <p className="credits__quiet">Loading the results.</p>;
  if (card === "failed") return <p className="credits__quiet" data-state="failed">The results could not be loaded. Please try again later.</p>;
  return (
    <div data-state="ready">
      <ul className="scores">
        {card.checks.map((c) => (
          <li key={c.id}>
            <h3>{c.question}</h3>
            <p className="scores__answer">{c.answer}</p>
            {c.note === "" ? null : <p>{c.note}</p>}
            <p className="scores__against">
              {c.good ? "Good." : "Not good enough yet."} Checked against: {c.against}.{" "}
              {c.independent ? "These measurements were not used to build the map." : "The map uses these too, so this shows we copied them faithfully."}
            </p>
          </li>
        ))}
      </ul>
      <p className="credits__quiet">Star data built on {card.built}.</p>
    </div>
  );
}

const target = document.getElementById("scores");
if (target) {
  target.textContent = "";
  createRoot(target).render(<Scores />);
}
