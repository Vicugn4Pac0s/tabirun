import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { RouteBackLink } from "./RouteBackLink";

const meta = {
  title: "Features/Route/RouteBackLink",
  component: RouteBackLink,
  parameters: { layout: "centered" },
  args: { href: "/", label: "登録ルートに戻る" },
} satisfies Meta<typeof RouteBackLink>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Disabled: Story = { args: { disabled: true } };
