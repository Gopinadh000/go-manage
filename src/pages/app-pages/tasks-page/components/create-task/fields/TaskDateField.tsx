import DatePickerField from '../../../../../../components/ui/inputs/date-picker-field/DatePickerField'
import type { Dayjs } from 'dayjs'

interface TaskDateFieldProps {
  label: string
  name: string
  value: Dayjs | null
  minDate?: Dayjs
  error?: string
  onChange: (value: Dayjs | null) => void
}

const TaskDateField = ({
  label,
  name,
  value,
  minDate,
  error,
  onChange,
}: TaskDateFieldProps) => (
  <div className="min-w-0">
    <label htmlFor={name} className="sr-only">{label}</label>
    <DatePickerField
      id={name}
      label={label}
      value={value}
      minDate={minDate}
      error={error}
      onChange={onChange}
    />
  </div>
)

export default TaskDateField
