import type { BrewInput, Grinder, Method } from "../store/types";

export type FieldErrors = Partial<Record<keyof BrewInput, string>>;

const EPSILON = 1e-9;

/** Checks a brew against its method and its grinder's range. Returns one message per bad field. */
export function validateBrew(input: BrewInput, method: Method, grinder: Grinder): FieldErrors {
  const errors: FieldErrors = {};
  const pourOver = method.kind === "pour_over";

  const { settingMin: min, settingMax: max, settingStep: step } = grinder;
  if (
    !Number.isFinite(input.grindSetting) ||
    input.grindSetting < min ||
    input.grindSetting > max
  ) {
    errors.grindSetting = `Grind setting must be between ${min} and ${max} for ${grinder.name}.`;
  } else {
    const steps = (input.grindSetting - min) / step;
    if (Math.abs(steps - Math.round(steps)) > EPSILON) {
      errors.grindSetting = `Grind setting must move in steps of ${step} from ${min}.`;
    }
  }

  if (!(input.doseG > 0)) errors.doseG = "Dose must be more than 0 g.";

  if (pourOver) {
    if (input.waterG === null || !(input.waterG > 0)) {
      errors.waterG = "Water is required for pour-over and must be more than 0 g.";
    }
    if (input.yieldG !== null) errors.yieldG = "Yield only applies to espresso.";
    if (input.puckPrep.trim() !== "") errors.puckPrep = "Puck prep only applies to espresso.";
  } else {
    if (input.yieldG === null || !(input.yieldG > 0)) {
      errors.yieldG = "Yield is required for espresso and must be more than 0 g.";
    }
    if (input.waterG !== null) errors.waterG = "Water only applies to pour-over.";
    if (input.pourSteps.length > 0) errors.pourSteps = "Pour steps only apply to pour-over.";
  }

  if (input.waterTempC !== null && !(input.waterTempC > 0 && input.waterTempC <= 100)) {
    errors.waterTempC = "Water temperature must be between 0 and 100 °C.";
  }
  if (input.totalTimeS !== null && !(Number.isInteger(input.totalTimeS) && input.totalTimeS >= 0)) {
    errors.totalTimeS = "Total time must be a whole number of seconds, 0 or more.";
  }
  if (
    input.rating !== null &&
    !(Number.isInteger(input.rating) && input.rating >= 1 && input.rating <= 5)
  ) {
    errors.rating = "Rating must be a whole number from 1 to 5.";
  }
  if (Number.isNaN(input.brewedAt.getTime())) errors.brewedAt = "Brewed at must be a valid date.";

  if (pourOver && !errors.pourSteps) {
    const message = pourStepsError(input);
    if (message) errors.pourSteps = message;
  }
  return errors;
}

function pourStepsError(input: BrewInput): string | null {
  let prevStart = -1;
  let prevTotal = 0;
  for (const s of input.pourSteps) {
    if (!Number.isInteger(s.startS) || s.startS < 0 || s.startS <= prevStart) {
      return "Pour steps need increasing whole-second start times.";
    }
    if (!(s.targetTotalG > prevTotal)) return "Each pour step's target total must grow.";
    prevStart = s.startS;
    prevTotal = s.targetTotalG;
  }
  if (input.waterG !== null && prevTotal > input.waterG + EPSILON) {
    return "A pour step's target total is more than the water.";
  }
  return null;
}
