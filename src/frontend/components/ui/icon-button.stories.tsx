import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Trash2 } from "lucide-react";
import { IconButton } from "./IconButton";

const variants = ["destructive", "destructiveOverlay"] as const;
const sizes = ["default", "sm"] as const;
const backgrounds = {
  destructive: ["bg-background"],
  destructiveOverlay: ["bg-neutral-100", "bg-neutral-900"],
};

const meta = {
  title: "UI/IconButton",
  component: IconButton,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    controls: {
      include: ["variant", "size", "loading", "disabled", "aria-label"],
    },
  },
  argTypes: {
    icon: { control: false },
    variant: {
      control: "select",
      options: variants,
    },
    size: { control: "select", options: sizes },
    loading: { control: "boolean" },
    disabled: { control: "boolean" },
    "aria-label": { control: "text" },
  },
  args: {
    icon: Trash2,
    "aria-label": "削除する",
    variant: "destructive",
    size: "default",
    loading: false,
    disabled: false,
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  name: "操作（配色・サイズ・状態を選択）",
};

export const VariantsAndSizes: Story = {
  name: "配色・サイズ一覧",
  parameters: {
    controls: { include: ["loading", "disabled"] },
  },
  render: (args) => (
    <div className="flex flex-col gap-6">
      {variants.map((variant) => (
        <section key={variant} className="space-y-2" aria-label={variant}>
          <h2 className="text-sm font-semibold">{variant}</h2>
          <div className="flex flex-wrap gap-3">
            {backgrounds[variant].map((background) => (
              <div
                key={background}
                className={`flex items-center gap-3 rounded-md p-3 ${background}`}
              >
                {sizes.map((size) => (
                  <IconButton
                    key={size}
                    {...args}
                    variant={variant}
                    size={size}
                  />
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  ),
};
