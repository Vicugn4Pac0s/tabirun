import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import SubActionButton from "./SubActionButton";

const meta = {
  title: "Features/RoutePoints/SubActionButton",
  component: SubActionButton,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  args: { type: "undo", label: "1つ戻す", onClick: fn() },
} satisfies Meta<typeof SubActionButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Undo: Story = {};
export const Details: Story = {
  args: { type: "save", label: "詳細入力へ" },
};
export const Update: Story = { args: { type: "save", label: "更新する" } };
export const Disabled: Story = { args: { disabled: true } };
export const Saving: Story = {
  args: { type: "save", label: "更新中...", disabled: true },
};
