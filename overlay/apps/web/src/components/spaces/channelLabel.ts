import type { ThreadGroup } from "@t3tools/contracts";

// Older channels may already include the prefix in their saved name.
export const channelLabel = (name: string) => "#" + name.trim().replace(/^(?:#\s*)+/, "");

export type ChannelsByGroup = ReadonlyMap<string, { readonly name: string }>;

export function groupChoices(groups: readonly ThreadGroup[], channels?: ChannelsByGroup) {
  return groups
    .map((group) => {
      const channel = channels?.get(group.id);
      return {
        group,
        isChannel: !!channel,
        label: channel ? channelLabel(channel.name) : group.name,
      };
    })
    .sort((a, b) => Number(b.isChannel) - Number(a.isChannel));
}

export function matchGroupChoice(choices: ReturnType<typeof groupChoices>, query: string) {
  // A bare name picks a plain group when both exist. The # prefix selects the channel.
  return (
    choices.find((item) => item.label.toLowerCase() === query) ??
    choices.find((item) => item.isChannel && item.label.slice(1).toLowerCase() === query)
  );
}
