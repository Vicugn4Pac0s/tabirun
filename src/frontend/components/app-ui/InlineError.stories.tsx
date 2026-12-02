import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { InlineError } from "./InlineError";

const meta = {
  title: "App UI/InlineError",
  component: InlineError,
  args: {
    children: "データを取得できませんでした。時間をおいて再度お試しください。",
  },
} satisfies Meta<typeof InlineError>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
