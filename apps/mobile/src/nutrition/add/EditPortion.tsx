import type { Language } from "../../i18n/languages";
import type { Meal, Portion } from "../plan";
import { isQuick } from "../quickAdd";
import { QuickAddForm } from "../QuickAddForm";
import { AddFrame, StepPage } from "./AddFrame";
import { GramsStep } from "./GramsStep";

type Props = {
  visible: boolean;
  meal: Meal;
  /** The food touched in the diary; null once it is taken away. */
  portion: Portion | null;
  language: Language;
  /** The portion as it is now: other grams, or a «Quick add»'s numbers. */
  onPortion: (portion: Portion) => void;
  onRemove: () => void;
  onClose: () => void;
};

/**
 * A food touched in the diary (TASK-694): the same page as in «Add food»,
 * on its grams, or on the numbers of a «Quick add» (TASK-629), with
 * «Remove». Saved or taken away, it goes back to the diary.
 */
export function EditPortion({
  visible,
  meal,
  portion,
  language,
  onPortion,
  onRemove,
  onClose,
}: Props) {
  return (
    <AddFrame
      visible={visible && portion !== null}
      onBack={onClose}
      testID="edit-portion"
    >
      {portion !== null &&
        (isQuick(portion.food) ? (
          <StepPage onClose={onClose} testID="edit-portion-quick">
            <QuickAddForm
              portion={portion}
              onPortion={onPortion}
              onRemove={onRemove}
              onCancel={onClose}
            />
          </StepPage>
        ) : (
          <GramsStep
            food={portion.food}
            language={language}
            meal={meal}
            start={String(portion.grams)}
            written
            onPortion={onPortion}
            onRemove={onRemove}
            onClose={onClose}
          />
        ))}
    </AddFrame>
  );
}
