import type { Language } from "../../i18n/languages";
import { BarcodeStep } from "../BarcodeStep";
import type { Food } from "../foods";
import type { LocalDay } from "../localDay";
import { OwnFoodForm } from "../OwnFoodForm";
import { FoodPhotoStep } from "../photo/FoodPhotoStep";
import type { Meal, Portion } from "../plan";
import { isQuick } from "../quickAdd";
import { QuickAddForm } from "../QuickAddForm";
import type { FoodState } from "./addedNow";
import { StepPage } from "./AddFrame";
import { GramsStep } from "./GramsStep";

/** What stands over the lists of «Add food», one thing at a time. In all of
 * them `written` is the portion of the meal it changes; null for a new one. */
export type Step =
  /** How much of `food`; `typed` is what its field starts from. */
  | { at: "grams"; food: Food; written: Portion | null; typed: string }
  /** One of the user's own: a new one, with the barcode it is written for,
   * or `food` rewritten, on the way back to its grams. */
  | {
      at: "own";
      food: Food | null;
      written: Portion | null;
      typed: string;
      barcode?: string;
    }
  | { at: "quick"; written: Portion | null }
  | { at: "barcode" }
  | { at: "photo" };

/** «My food» with nothing written yet. */
export const NEW_OWN: Extract<Step, { at: "own" }> = {
  at: "own",
  food: null,
  written: null,
  typed: "",
};

/** What the name of `food` opens: its grams, from the ones it has in the
 * meal or had the last time, or the numbers of a «Quick add». */
export function stepOf(food: Food, state: FoodState): Step {
  const written = state.at === "added" ? state.portion : null;
  return isQuick(food)
    ? { at: "quick", written }
    : {
        at: "grams",
        food,
        written,
        typed: state.at === "new" ? "" : String(state.portion.grams),
      };
}

/** Where «back» goes from `step`: to the grams of the food being rewritten,
 * else to the lists (null). */
export function stepBefore(step: Step): Step | null {
  return step.at === "own" && step.food !== null
    ? { at: "grams", food: step.food, written: step.written, typed: step.typed }
    : null;
}

type Props = {
  step: Step;
  day: LocalDay;
  meal: Meal;
  language: Language;
  ownFoods: readonly Food[];
  /** What is typed in the search: the name a new food starts from. */
  startName: string;
  /** What a food is in the meal now. */
  stateOf: (food: Food) => FoodState;
  /** On to another step, or back to the lists with null. */
  onStep: (step: Step | null) => void;
  /** The portion to write: a new one, or in the place of `written`. */
  onPortion: (portion: Portion, written: Portion | null) => void;
  onRemove: (written: Portion) => void;
  onLogIn?: () => void;
  /** Out of «Add food», back to the diary. */
  onClose: () => void;
  fetchFn?: typeof fetch;
};

/** The steps of the new «Add food» (TASK-694 part A2): the grams, and the
 * same forms as in the sheet of before, each on a page of its own. */
export function AddStep({
  step,
  day,
  meal,
  language,
  ownFoods,
  startName,
  stateOf,
  onStep,
  onPortion,
  onRemove,
  onLogIn,
  onClose,
  fetchFn,
}: Props) {
  const back = () => onStep(stepBefore(step));

  if (step.at === "grams") {
    const { food, written, typed } = step;
    const own = ownFoods.some((each) => each.key === food.key);
    return (
      <GramsStep
        food={food}
        language={language}
        meal={meal}
        start={typed}
        written={written !== null}
        onPortion={(portion) => onPortion(portion, written)}
        onRemove={() => written !== null && onRemove(written)}
        onEdit={
          own ? (now) => onStep({ at: "own", food, written, typed: now }) : undefined
        }
        onBack={back}
        onClose={onClose}
      />
    );
  }

  return (
    <StepPage onBack={back} onClose={onClose} testID={`add-food-step-${step.at}`}>
      {step.at === "quick" && (
        <QuickAddForm
          portion={step.written}
          startName={startName}
          onPortion={(portion) => onPortion(portion, step.written)}
          onRemove={() => step.written !== null && onRemove(step.written)}
          onCancel={back}
        />
      )}
      {step.at === "own" && (
        <OwnFoodForm
          food={step.food}
          startName={startName}
          barcode={step.barcode}
          onSaved={(food) =>
            onStep({ at: "grams", food, written: step.written, typed: step.typed })
          }
          onDeleted={() => onStep(null)}
          onCancel={back}
        />
      )}
      {step.at === "barcode" && (
        <BarcodeStep
          own={ownFoods}
          // Kept already, it may be in the meal: its portion is changed then.
          onFood={(food) => onStep(stepOf(food, stateOf(food)))}
          onEdit={(food) => {
            const next = stepOf(food, stateOf(food));
            onStep(next.at === "grams" ? { ...next, at: "own" } : next);
          }}
          onOwn={(barcode) => onStep({ ...NEW_OWN, barcode })}
          onCancel={back}
          fetchFn={fetchFn}
        />
      )}
      {step.at === "photo" && (
        <FoodPhotoStep
          day={day}
          meal={meal}
          onLogIn={onLogIn}
          onSent={onClose}
          onSearch={back}
        />
      )}
    </StepPage>
  );
}
