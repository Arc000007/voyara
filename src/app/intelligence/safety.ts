import { sourceHost } from "../advisory";
import { cities } from "../cities";
import { db } from "../identity";
import type { Answer } from "./types";

// This path never forwards a safety request to an inference service or chat memory.
export async function safetyBrief(
  question: string,
  started: number,
): Promise<Answer | null> {
  const distress =
    /\b(sos|emergency|in danger|need help now|call (?:the )?police|send help)\b/i.test(
      question,
    );
  if (
    !distress &&
    !/\b(safe|safety|unsafe|crime|advisories|advisory|alerts?|warnings?|evacuation|theft|flooding|security situation)\b/i.test(
      question,
    )
  )
    return null;
  const answer: Answer = {
    text: "",
    mode: "Local safety",
    offers: [],
    sources: [],
    tools: [],
    ms: 0,
  };
  if (distress) {
    answer.text =
      "No alert was sent. If you are in immediate danger, contact local emergency services directly. The Voyara help desk is a local reporting tool.";
    answer.action = { title: "Open local help desk", url: "?section=Help" };
    return answer;
  }
  const matches = Object.keys(cities).filter((city) =>
    new RegExp("\\b" + city + "\\b", "i").test(question),
  );
  const city = matches.length === 1 ? matches[0] : "";
  if (!city) {
    answer.text =
      "Name one supported city to check reviewed reports: " +
      Object.keys(cities).join(", ") +
      ". Conditions are unknown without current local reports.";
    return answer;
  }
  const { rows } = await db.query(
    `SELECT sector,category,headline,source,reported,critical FROM "Advisory" WHERE city=$1 AND withdrawn IS NULL AND reported>now()-interval '24 hours' AND reported<=now() ORDER BY critical DESC,reported DESC,id LIMIT 12`,
    [city],
  );
  answer.tools.push("Reviewed advisories · " + city);
  const selected = rows.filter((r) => sourceHost(r.source)).slice(0, 6);
  answer.sources = selected.map((r) => ({
    title: r.category + " · " + sourceHost(r.source),
    body: r.headline + " · " + r.reported.toISOString().slice(0, 16) + " UTC",
    url: r.source,
  }));
  answer.text =
    city +
    " · " +
    new Date().toISOString().slice(0, 16) +
    " UTC\n" +
    (selected.length
      ? selected
          .map(
            (r, i) =>
              (r.critical ? "Critical · " : "") +
              r.sector +
              " · " +
              r.headline +
              " [" +
              (i + 1) +
              "]",
          )
          .join("\n") +
        "\nSnapshot of up to six reports from the past 24 hours. Recheck sources before travelling."
      : "No recent reviewed reports. Current conditions unknown.");
  answer.ms = Date.now() - started;
  return answer;
}
