import TextArea from '../../../../../../components/ui/inputs/text-area/TextArea'

interface TaskDescriptionFieldProps {
  value: string
  error?: string
  onChange: (value: string) => void
}

const TaskDescriptionField = ({
  value,
  error,
  onChange,
}: TaskDescriptionFieldProps) => (
  <div className="space-y-1">
    <TextArea
      label="Description"
      name="taskDescription"
      placeholder="Add details, requirements, or notes"
      value={value}
      rows={5}
      maxLength={5000}
      error={error}
      onChange={(event) => onChange(event.target.value)}
    />
    {!error && (
      <p className="text-right text-[11px] text-app-text-muted">
        {value.length}/5000
      </p>
    )}
  </div>
)

export default TaskDescriptionField
