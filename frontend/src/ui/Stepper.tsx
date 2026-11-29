import type { ReactNode } from "react";

export interface StepperProps {
  steps: string[];
  current: number;
  children?: ReactNode;
}

export function Stepper({ steps, current, children }: StepperProps) {
  return (
    <div className="ui-stepper">
      <ol className="ui-stepper__list">
        {steps.map((step, index) => {
          const state = index < current ? "complete" : index === current ? "active" : "upcoming";

          return (
            <li
              key={`${index}-${step}`}
              className="ui-stepper__step"
              data-state={state}
              aria-current={index === current ? "step" : undefined}
            >
              <span className="ui-stepper__index">{index + 1}</span>
              <span className="ui-stepper__label">{step}</span>
            </li>
          );
        })}
      </ol>
      {children ? <div className="ui-stepper__content">{children}</div> : null}
    </div>
  );
}

export default Stepper;
