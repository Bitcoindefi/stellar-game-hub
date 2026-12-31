import type { create as es } from "./es";

export const create: typeof es = {
  metaTitle: "Make a game with your agent",
  metaDescription: "Write your idea, copy the prompt and give it to Claude, Codex or Gemini. The hub hands it the guide, free resources, an example game and a checker.",
  title: "Tell an agent your idea",
  lead: "Write what game you want, copy the prompt and paste it in Claude, Codex, Gemini or the one you use. The hub hands it the guide, the resources and a whole game to look inside.",

  ideaLabel: "What is your game about?",
  ideaPlaceholder: "A lighthouse keeper who blows storms away. Every night the wind gets stronger.",
  ideaHint: "If you don't have one yet, leave it empty: your agent will suggest three.",
  promptLabel: "The prompt for your agent",
  copyPrompt: "Copy the prompt",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Couldn't copy. Select the text and copy it by hand.",

  connectTitle: "Connect the hub to it",
  connectBody: "This way your agent uses the hub's tools directly. No account, no key, nothing to install. If you don't connect it, the prompt still works in an agent that can read web pages.",
  clientLabel: "Which agent you use",
  otherClient: "Another one",
  clients: {
    "claude-code": ["Paste this in the terminal, in the folder where you'll make the game.", "Open Claude Code and paste the prompt."],
    claude: ["On claude.ai or in the app, go to Customize, Connectors.", "Press Add, custom connector, and paste this address.", "Choose no sign-in and add it. On a team plan, whoever manages it has to do this."],
    codex: ["Paste this in the terminal.", "Open Codex in the game's folder and paste the prompt."],
    gemini: ["Paste this in the terminal.", "Open Gemini CLI in the game's folder and paste the prompt."],
    vscode: ["In the game's folder, save this in a file named .mcp.json.", "Open the chat in agent mode and paste the prompt."],
    other: ["Look in its settings for how to add an MCP server by address (HTTP), and use this one."],
  },

  getsTitle: "What your agent gets",
  gets: {
    guide: { title: "The guide", body: "What a game can do inside the hub, how much it can weigh and what makes a good one." },
    directory: { title: (count: number) => `${count} resources`, body: "Screens from OpenGame, icons, sounds, fonts and Blender tools. Each with its license.", link: "See the directory" },
    models: { title: "3D models and sounds", body: "It searches Polyfork's free catalog and makes sound effects: jumps, coins, hits.", link: "Search models" },
    characters: { title: "Animated 3D characters", body: "It explains how to connect to OpenGame's database, with more than 2,300 characters free for your game, and which ones fit in the hub.", link: "See the characters" },
    starter: { title: "A whole game", body: "Apagón: five small files, nothing to compile, to see how it's made.", link: "Play Apagón" },
    check: { title: "A checker", body: "Before publishing, it says what would break in the hub: missing files, things loaded from other sites, sizes." },
    stellar: { title: "Scores on Stellar", body: "If your game can be replayed move by move, how to have a contract check the score.", link: "See one working" },
  },

  thenTitle: "From the agent to the hub",
  then: [
    { title: "Play it yourself", body: "Your agent tells you how to open it. Try it on a computer and a phone, and ask for changes until you like it." },
    { title: "Upload the folder", body: "In Publish, with the name, the screenshots and your signature. That page says whether games are being received today." },
    { title: "We play it", body: "Someone from the hub reviews it. It shows up when they approve it." },
  ],
  publishLink: "Go to Publish",
};
