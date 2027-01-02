import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { RouteCard } from "./RouteCard";
import { RouteCardList } from "./RouteCardList";

const routes = [
  {
    id: 1,
    title: "川沿いのランニングコース",
    distanceCategory: "middle",
    thumbnailUrl: "/images/home-hero.jpg",
  },
  {
    id: 2,
    title: "公園を巡るルート",
    distanceCategory: "middle",
    thumbnailUrl: null,
  },
  {
    id: 3,
    title: "街中を走るルート",
    distanceCategory: "extra_long",
    thumbnailUrl: null,
  },
] as const;

const meta = {
  title: "Features/Route/RouteCardList",
  component: RouteCardList,
  parameters: { layout: "fullscreen" },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-6xl bg-background px-4 py-8 md:px-8">
        <Story />
      </div>
    ),
  ],
  args: {
    children: routes.map((route) => <RouteCard key={route.id} route={route} />),
  },
} satisfies Meta<typeof RouteCardList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
