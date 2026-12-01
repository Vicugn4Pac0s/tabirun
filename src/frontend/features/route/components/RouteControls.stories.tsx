import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";
import SubActionButton from "~/frontend/features/route-points/components/SubActionButton";
import { RouteControls } from "./RouteControls";

const meta = {
  title: "Features/Route/RouteControls",
  component: RouteControls,
  parameters: { layout: "centered" },
  args: {
    pointType: "add",
    canTogglePoint: true,
    onTogglePoint: fn(),
    leftButton: <SubActionButton type="undo" label="1つ戻す" onClick={fn()} />,
    rightButton: (
      <SubActionButton type="save" label="詳細入力へ" onClick={fn()} />
    ),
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
  args: { pointType: "delete" },
};
export const CannotAddPoint: Story = {
  args: { canTogglePoint: false },
};
export const Saving: Story = {
  args: {
    canTogglePoint: false,
    leftButton: <SubActionButton type="undo" label="1つ戻す" disabled />,
    rightButton: <SubActionButton type="save" label="保存中..." disabled />,
  },
};
