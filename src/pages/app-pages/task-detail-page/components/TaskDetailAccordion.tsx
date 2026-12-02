import type { ReactNode } from 'react'
import { Accordion, AccordionDetails, AccordionSummary } from '@mui/material'
import { ExpandMore } from '@mui/icons-material'

interface TaskDetailAccordionProps {
  title: string
  defaultExpanded?: boolean
  children: ReactNode
}

const TaskDetailAccordion = ({
  title,
  defaultExpanded = true,
  children,
}: TaskDetailAccordionProps) => (
  <Accordion
    defaultExpanded={defaultExpanded}
    disableGutters
    elevation={0}
    sx={{
      overflow: 'hidden',
      border: '1px solid var(--app-border)',
      borderRadius: '6px',
      backgroundColor: 'var(--app-surface)',
      color: 'var(--app-text)',
      '&:before': { display: 'none' },
      '&.Mui-expanded': { margin: 0 },
    }}
  >
    <AccordionSummary
      expandIcon={<ExpandMore fontSize="small" />}
      sx={{
        minHeight: 48,
        px: 1.5,
        '&.Mui-expanded': { minHeight: 48 },
        '& .MuiAccordionSummary-content': { my: 1.5 },
        '& .MuiAccordionSummary-content.Mui-expanded': { my: 1.5 },
        '& .MuiSvgIcon-root': { color: 'var(--app-text-muted)' },
      }}
    >
      <span className="text-sm font-semibold text-app-text">{title}</span>
    </AccordionSummary>
    <AccordionDetails sx={{ px: 1.5, py: 1, borderTop: '1px solid var(--app-border)' }}>
      {children}
    </AccordionDetails>
  </Accordion>
)

export default TaskDetailAccordion
