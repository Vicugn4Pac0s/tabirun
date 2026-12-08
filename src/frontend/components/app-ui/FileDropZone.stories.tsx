import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FilePlus } from "lucide-react";
import { fn } from "storybook/test";
import { FileDropZone } from "./FileDropZone";

const meta = {
  title: "App UI/FileDropZone",
  component: FileDropZone,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-80 max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    inputLabel: "添付するファイル",
    onFilesSelected: fn(),
    children: (
      <>
        <FilePlus aria-hidden="true" />
        ファイルを添付
      </>
    ),
  },
} satisfies Meta<typeof FileDropZone>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = {
  args: { loading: true },
};
