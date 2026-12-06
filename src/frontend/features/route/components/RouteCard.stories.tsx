import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { RouteCard } from "./RouteCard";

const meta = {
  title: "Features/Route/RouteCard",
  component: RouteCard,
  decorators: [
    (Story) => (
      <div className="w-[75vw] max-w-[348px] bg-background">
        <Story />
      </div>
    ),
  ],
  args: {
    route: {
      id: 1,
      title: "川沿いを走るランニングコース",
      distanceMeters: 5200,
      thumbnailUrl: null,
    },
    pace: "6:10",
  },
} satisfies Meta<typeof RouteCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "写真なし" };
export const Unmeasured: Story = {
  args: {
    route: {
      id: 2,
      title: "距離のないルート",
      distanceMeters: null,
      thumbnailUrl: null,
    },
  },
};
