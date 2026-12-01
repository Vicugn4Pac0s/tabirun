import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import { RouteControls } from "./RouteControls";

const meta = {
  title: "Features/Route/RouteControls",
  component: RouteControls,
  parameters: { layout: "centered" },
  args: {
    pointAction: { type: "add", disabled: false, onClick: fn() },
    undoAction: { disabled: false, onClick: fn() },
    saveAction: { label: "詳細入力へ", disabled: false, onClick: fn() },
  },
  decorators: [
    (Story) => (
      <div className="w-80 max-w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RouteControls>;
export default meta;
type Story = StoryObj<typeof meta>;

export const AddPoint: Story = {};
export const DeletePoint: Story = {
  args: { pointAction: { type: "delete", disabled: false, onClick: fn() } },
};
export const CannotAddPoint: Story = {
  args: { pointAction: { type: "add", disabled: true, onClick: fn() } },
};
export const Saving: Story = {
  args: {
    pointAction: { type: "add", disabled: true, onClick: fn() },
    undoAction: { disabled: true, onClick: fn() },
    saveAction: { label: "保存中...", disabled: true, onClick: fn() },
  },
};
