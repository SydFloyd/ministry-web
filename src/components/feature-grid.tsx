import type { BuildStatus, MinistryFeature } from "@/lib/ministry-features";

type FeatureGridProps = {
  features: MinistryFeature[];
};

const statusLabels: Record<BuildStatus, string> = {
  scaffolded: "Scaffolded",
  planned: "Planned",
  future: "Future",
};

export function FeatureGrid({ features }: FeatureGridProps) {
  return (
    <div className="feature-grid">
      {features.map((feature) => (
        <article key={feature.id} className="feature-card">
          <div className="feature-head">
            <h3>{feature.title}</h3>
            <span className={`status-pill status-${feature.status}`}>
              {statusLabels[feature.status]}
            </span>
          </div>

          <p>{feature.summary}</p>
          <p className="feature-meta">{feature.visibility} section</p>

          <ul className="mini-list">
            {feature.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
