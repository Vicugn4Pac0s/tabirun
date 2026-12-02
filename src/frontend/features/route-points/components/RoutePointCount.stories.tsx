import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ROUTE_POINTS_MAX } from "~/shared/schemas";
import { RoutePointCount } from "./RoutePointCount";

const meta = {
  title: "Features/RoutePoints/RoutePointCount",
  component: RoutePointCount,
  parameters: { layout: "centered" },
  args: { count: 4 },
} satisfies Meta<typeof RoutePointCount>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const AtLimit: Story = { args: { count: ROUTE_POINTS_MAX } };
