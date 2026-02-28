import { CheckCircle2, Search, Building2, FlaskConical, Calculator } from "lucide-react";

export type Step = "input" | "financials" | "pipelines" | "result";

interface StepIndicatorProps {
  currentStep: Step;
}

const steps: { id: Step; label: string; icon: React.ReactNode }[] = [
  { id: "input", label: "启动", icon: <Search className="w-4 h-4" /> },
  {
    id: "financials",
    label: "企业概况",
    icon: <Building2 className="w-4 h-4" />,
  },
  {
    id: "pipelines",
    label: "管线评估",
    icon: <FlaskConical className="w-4 h-4" />,
  },
  {
    id: "result",
    label: "估值结果",
    icon: <Calculator className="w-4 h-4" />,
  },
];

export function StepIndicator({ currentStep }: StepIndicatorProps) {
  const getStepIndex = (step: Step) => steps.findIndex((s) => s.id === step);
  const currentIndex = getStepIndex(currentStep);

  return (
    <div className="w-full py-6 mb-6">
      <div className="flex items-center justify-between relative max-w-xl mx-auto px-4">
        <div className="absolute left-0 top-1/2 transform -translate-y-1/2 w-full h-0.5 bg-secondary -z-10" />
        <div
          className="absolute left-0 top-1/2 transform -translate-y-1/2 h-0.5 bg-primary transition-all duration-500 -z-10"
          style={{ width: `${(currentIndex / (steps.length - 1)) * 100}%` }}
        />

        {steps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <div
              key={step.id}
              className="flex flex-col items-center bg-background px-3"
            >
              <div
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 shadow-sm
                  ${isCompleted || isCurrent ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30 bg-background text-muted-foreground"}
                `}
              >
                {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : step.icon}
              </div>
              <span
                className={`mt-2 text-xs font-medium tracking-wide ${isCurrent ? "text-primary" : "text-muted-foreground"}`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { steps };
