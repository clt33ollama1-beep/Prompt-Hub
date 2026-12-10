export interface PresetCover {
  id: string;
  label: string;
  url: string;
}

export const PRESET_COVERS: PresetCover[] = [
  {
    id: 'security',
    label: 'Security',
    url: '/src/assets/images/cover_security_audit_1796916835031.jpg',
  },
  {
    id: 'sql',
    label: 'Database',
    url: '/src/assets/images/cover_sql_database_1796916834873.jpg',
  },
  {
    id: 'debug',
    label: 'Debugging',
    url: '/src/assets/images/cover_debugging_trace_1796916835856.jpg',
  },
  {
    id: 'refactor',
    label: 'Refactor',
    url: '/src/assets/images/cover_typescript_refactor_1796916833186.jpg',
  },
  {
    id: 'architecture',
    label: 'Architecture',
    url: '/src/assets/images/cover_architecture_adr_1796916833346.jpg',
  },
  {
    id: 'devops',
    label: 'DevOps',
    url: '/src/assets/images/cover_devops_containers_1796916836100.jpg',
  },
];
