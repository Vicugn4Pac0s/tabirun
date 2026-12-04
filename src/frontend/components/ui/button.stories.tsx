import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "./button";

const variants = ["default", "outline", "ghost", "destructive"] as const;
const sizes = ["default", "sm", "lg"] as const;

const meta = {
  title: "UI/Button",
  component: Button,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  argTypes: {
    variant: { control: "select", options: variants },
    size: { control: "select", options: sizes },
    type: { control: "select", options: ["button", "submit", "reset"] },
    disabled: { control: "boolean" },
    asChild: { control: false },
  },
  args: {
    children: "保存する",
    type: "button",
    variant: "default",
    size: "lg",
    disabled: false,
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  name: "操作（variant・sizeを選択）",
};
export const VariantsAndSizes: Story = {
  name: "variant・size一覧",
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => (
    <div className="flex flex-col gap-8">
      {variants.map((variant) => (
        <section key={variant} aria-label={variant} className="space-y-3">
          <h2 className="text-sm font-semibold">{variant}</h2>
          <div className="flex flex-wrap items-end gap-6">
            {sizes.map((size) => (
              <div key={size} className="flex flex-col items-start gap-2">
                <span className="text-xs text-muted-foreground">{size}</span>
                <Button
                  type="button"
                  variant={variant}
                  size={size}
                  disabled={disabled}
                >
                  保存する
                </Button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  ),
};
export const Disabled: Story = { args: { disabled: true } };
