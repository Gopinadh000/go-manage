import InputField from '../../../../../../components/ui/inputs/input-field/InputField'

interface TaskNameFieldProps {
  value: string
  error?: string
  onChange: (value: string) => void
}

const TaskNameField = ({ value, error, onChange }: TaskNameFieldProps) => (
  <div className="space-y-1">
    <InputField
      label="Task name"
      name="taskName"
      type="text"
      placeholder="Give your task a clear name"
      value={value}
      required
      maxLength={150}
      error={error}
      onChange={(event) => onChange(event.target.value)}
    />
    <div className="flex justify-between gap-3 text-[11px] text-app-text-muted">
      <span>A short, specific title works best.</span>
      <span>{value.length}/150</span>
    </div>
  </div>
)

export default TaskNameField
