import { Save, Undo2 } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "~/frontend/lib/utils";

type Props = {
  type: "undo" | "save";
  label: string;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
};

/** アイコンとラベルを縦に並べた補助操作を表示する。操作と無効状態は呼出側で決める。 */
const SubActionButton = ({
  type,
  label,
  disabled = false,
  className,
  onClick,
}: Props) => {
  const Icon = type === "undo" ? Undo2 : Save;
  return (
    <motion.button
      type="button"
      className={cn(
        "flex h-12 w-full min-w-0 flex-col items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-transparent text-xs leading-none text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring hover:enabled:bg-muted disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      disabled={disabled}
      onClick={onClick}
      whileTap={disabled ? undefined : { backgroundColor: "hsl(var(--muted))" }}
      transition={{
        duration: 0.1,
      }}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
      <span>{label}</span>
    </motion.button>
  );
};
export default SubActionButton;
