export const DEFAULT_SAMPLING_PLAN = {
  method: "yamane",
  population: "",
  marginError: "5",
  confidence: "95",
  proportion: "50",
  responseRate: "100"
};

const CONFIDENCE_Z = { 90: 1.645, 95: 1.96, 99: 2.576 };

export function calculateSamplingPlan(input = {}) {
  const method = input.method === "cochran" ? "cochran" : "yamane";
  const population = Number(input.population);
  const marginError = Number(input.marginError);
  const confidence = Number(input.confidence);
  const proportion = Number(input.proportion);
  const responseRate = Number(input.responseRate);

  if (!Number.isSafeInteger(population) || population < 1 || population > 1000000000) return null;
  if (!Number.isFinite(marginError) || marginError < 1 || marginError > 20) return null;
  if (!Number.isFinite(responseRate) || responseRate < 1 || responseRate > 100) return null;
  if (method === "cochran" && (!CONFIDENCE_Z[confidence] || !Number.isFinite(proportion) || proportion < 1 || proportion > 99)) return null;

  const error = marginError / 100;
  let estimatedSample;
  if (method === "yamane") {
    estimatedSample = population / (1 + population * error ** 2);
  } else {
    const z = CONFIDENCE_Z[confidence];
    const p = proportion / 100;
    const initialCochranSample = (z ** 2 * p * (1 - p)) / error ** 2;
    estimatedSample = initialCochranSample / (1 + (initialCochranSample - 1) / population);
  }

  const sampleSize = Math.min(population, Math.ceil(estimatedSample));
  const requiredInvitations = Math.ceil(sampleSize / (responseRate / 100));
  return {
    method,
    population,
    marginError,
    confidence: method === "cochran" ? confidence : null,
    proportion: method === "cochran" ? proportion : null,
    responseRate,
    sampleSize,
    requiredInvitations,
    invitations: Math.min(population, requiredInvitations)
  };
}
