import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { BackLink } from "./BackLink";

const meta = {
  title: "App UI/BackLink",
  component: BackLink,
  parameters: { layout: "centered" },
  args: { href: "/", children: "ホームへ戻る" },
} satisfies Meta<typeof BackLink>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Disabled: Story = { args: { disabled: true } };
