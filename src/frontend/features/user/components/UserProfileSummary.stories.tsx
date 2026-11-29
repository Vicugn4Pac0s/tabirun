import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { UserProfileSummary } from "./UserProfileSummary";

const meta = {
  title: "Features/User/UserProfileSummary",
  component: UserProfileSummary,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-6xl bg-background px-4 md:px-8">
        <Story />
      </div>
    ),
  ],
  args: {
    user: { name: "ランナー", image: null, pace: "5:30" },
    isLoading: false,
    error: null,
  },
} satisfies Meta<typeof UserProfileSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Unset: Story = { args: { user: null } };
export const Loading: Story = { args: { user: null, isLoading: true } };
export const Error: Story = { args: { user: null, error: "取得失敗" } };
