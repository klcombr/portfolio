export type Project = {
  id: string;
  name: string;
  description: string;
  tech: string[];
  repo: string;
  demo?: string;
};

/**
 * Descriptions and stacks come from the existing archive. Only the VISUALIS
 * repository is public under this exact name; the remaining source links point
 * at the GitHub profile so no link in the archive is dead.
 */
export const projects: Project[] = [
  {
    id: 'visualis',
    name: 'VISUALIS',
    description:
      'A universal visual intelligence layer. It gives text-based AI agents access to what an image actually contains.',
    tech: ['Python', 'Pillow', 'NumPy', 'MCP'],
    repo: 'https://github.com/klcombr/visualis',
  },
  {
    id: 'auren',
    name: 'AUREN',
    description:
      'An adaptive agent that watches the desktop, learns a workflow and then runs it without being asked twice.',
    tech: ['Python', 'AI', 'Automation'],
    repo: 'https://github.com/klcombr',
  },
  {
    id: 'ciro',
    name: 'CIRO',
    description:
      'A personal assistant built around voice, tool integrations and control over the machine it runs on.',
    tech: ['Python', 'FastAPI', 'MCP'],
    repo: 'https://github.com/klcombr',
  },
  {
    id: 'kortes',
    name: 'KORTES',
    description:
      'A bring-your-own-key website builder focused on generating and editing real web experiences.',
    tech: ['React', 'TypeScript', 'FastAPI'],
    repo: 'https://github.com/klcombr',
  },
];
