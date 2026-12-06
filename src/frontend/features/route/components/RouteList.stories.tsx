import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { RouteList } from "./RouteList";

const meta = {
  title: "Features/Route/RouteList",
  component: RouteList,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-6xl bg-background px-4 py-8 md:px-8">
        <Story />
      </div>
    ),
  ],
  args: {
    routes: [
      {
        id: 1,
        title: "川沿いのランニングコース",
        distanceMeters: 5200,
        thumbnailUrl: "/images/home-hero.jpg",
      },
      {
        id: 2,
        title: "公園を巡るルート",
        distanceMeters: 6000,
        thumbnailUrl: null,
      },
      {
        id: 3,
        title: "街中を走るルート",
        distanceMeters: 7600,
        thumbnailUrl: null,
      },
    ],
    pace: "6:10",
  },
} satisfies Meta<typeof RouteList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
