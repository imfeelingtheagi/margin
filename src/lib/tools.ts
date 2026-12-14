export const tools = {
  search: 'Search everywhere',
  library: 'Highlights & backups',
  history: 'Compare & version history',
  rename: 'Rename note',
  grid: 'Visual table editor',
  diagram: 'Mermaid editor',
  image: 'Resize image',
  print: 'Print preview',
}
export type Tool = keyof typeof tools
export const toolEntries = Object.entries(tools) as [Tool,string][]
