import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "./button";

const meta = {
  title: "UI/Button",
  component: Button,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  args: { children: "保存する", size: "lg" },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Disabled: Story = { args: { disabled: true } };
export const Outline: Story = { args: { variant: "outline" } };
export const Navigation: Story = {
  args: { asChild: true, children: <a href="#routes">ルートを作る</a> },
};
