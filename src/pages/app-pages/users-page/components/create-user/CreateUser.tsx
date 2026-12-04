import { useState, type ChangeEvent } from 'react'
import axios from 'axios'
import type { Dayjs } from 'dayjs'
import APPModal from '../../../../../components/ui/modal/Modal'
import Button from '../../../../../components/ui/button/Button'
import CloseIcon from '@mui/icons-material/Close'
import SaveIcon from '@mui/icons-material/Save'
import InputField from '../../../../../components/ui/inputs/input-field/InputField'
import SelectField from '../../../../../components/ui/inputs/select-field/SelectField'
import DatePickerField from '../../../../../components/ui/inputs/date-picker-field/DatePickerField'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import { validateUserField } from './validation'
import { apiClient } from '../../../../../services/api'

const roleOptions = [
  { label: 'Super Admin', value: 1001 },
  { label: 'Manager', value: 1002 },
  { label: 'User', value: 1003 },
]

type UserForm = {
  firstName: string
  lastName: string
  email: string
  dob: Dayjs | null
  role: number
}

type UserField = 'firstName' | 'lastName' | 'email'

type ApiResponse = {
  status?: boolean
  statusMessage?: string
}

const emptyUserData: UserForm = {
  firstName: '',
  lastName: '',
  email: '',
  dob: null,
  role: 0,
}

const emptyErrors = {
  firstName: '',
  lastName: '',
  email: '',
  dob: '',
  role: '',
}

interface CreateUserProps {
  open: boolean
  onClose: () => void
  refreshTable: () => void
}

const CreateUser = ({ open, onClose, refreshTable }: CreateUserProps) => {
  const [userData, setUserData] = useState<UserForm>(emptyUserData)
  const [errors, setErrors] = useState(emptyErrors)
  const [touched, setTouched] = useState<Record<UserField, boolean>>({
    firstName: false,
    lastName: false,
    email: false,
  })
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target
    if (name !== 'firstName' && name !== 'lastName' && name !== 'email') return

    setUserData((current) => ({ ...current, [name]: value }))
    if (touched[name]) {
      setErrors((current) => ({
        ...current,
        [name]: validateUserField(name, value),
      }))
    }
    setSubmitError('')
  }

  const handleInputBlur = (field: UserField) => {
    setTouched((current) => ({ ...current, [field]: true }))
    setErrors((current) => ({
      ...current,
      [field]: validateUserField(field, userData[field]),
    }))
  }

  const handleSelectChange = (event: { target: { value: string } }) => {
    const role = Number(event.target.value)
    setUserData((current) => ({ ...current, role }))
    setErrors((current) => ({
      ...current,
      role: validateUserField('role', role),
    }))
    setSubmitError('')
  }

  const handleDateChange = (dob: Dayjs | null) => {
    setUserData((current) => ({ ...current, dob }))
    setErrors((current) => ({
      ...current,
      dob: validateUserField('dob', dob),
    }))
    setSubmitError('')
  }

  const handleSubmit = async () => {
    if (submitting) return

    const nextErrors = {
      firstName: validateUserField('firstName', userData.firstName),
      lastName: validateUserField('lastName', userData.lastName),
      email: validateUserField('email', userData.email),
      dob: validateUserField('dob', userData.dob),
      role: validateUserField('role', userData.role),
    }
    setErrors(nextErrors)
    setTouched({ firstName: true, lastName: true, email: true })
    if (Object.values(nextErrors).some(Boolean)) return

    setSubmitting(true)
    setSubmitError('')
    try {
      const response = await apiClient.post<ApiResponse>('/users/user', {
        ...userData,
        dob: userData.dob?.format('YYYY-MM-DD'),
      })
      if (!response.data?.status) {
        setSubmitError(response.data?.statusMessage || 'Unable to add this user.')
        return
      }

      setUserData({ ...emptyUserData })
      setErrors({ ...emptyErrors })
      setTouched({ firstName: false, lastName: false, email: false })
      refreshTable()
      onClose()
    } catch (cause) {
      const message = axios.isAxiosError<ApiResponse>(cause)
        ? cause.response?.data?.statusMessage
        : cause instanceof Error
          ? cause.message
          : undefined
      setSubmitError(message || 'Unable to add this user. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex">
      <APPModal
        open={open}
        onClose={onClose}
        modalType="center"
        size="l"
        title="Add Workspace User"
        footerComponent={
          <div className="flex w-full flex-row justify-end gap-2">
            <Button
              onClick={onClose}
              variant="outlined"
              startIcon={<CloseIcon fontSize="small" />}
              label="Cancel"
              size="sm"
              disabled={submitting}
            />
            <Button
              onClick={() => void handleSubmit()}
              startIcon={<SaveIcon fontSize="small" />}
              label={submitting ? 'Adding...' : 'Add User'}
              size="sm"
              disabled={submitting}
            />
          </div>
        }
      >
        <div className="flex min-h-[300px] flex-col gap-4">
          {submitError && (
            <p role="alert" className="rounded border border-app-error/30 bg-app-error/5 p-2 text-sm text-app-error">
              {submitError}
            </p>
          )}
          <div className="flex gap-4">
            <InputField
              label="First Name"
              required
              type="text"
              placeholder="First name"
              name="firstName"
              value={userData.firstName}
              onChange={handleInputChange}
              error={errors.firstName}
              onBlur={() => handleInputBlur('firstName')}
              autoComplete="given-name"
            />
            <InputField
              label="Last Name"
              required
              type="text"
              placeholder="Last name"
              name="lastName"
              value={userData.lastName}
              onChange={handleInputChange}
              error={errors.lastName}
              onBlur={() => handleInputBlur('lastName')}
              autoComplete="family-name"
            />
          </div>
          <InputField
            label="Email"
            required
            type="email"
            placeholder="Email address"
            name="email"
            value={userData.email}
            onChange={handleInputChange}
            error={errors.email}
            onBlur={() => handleInputBlur('email')}
            autoComplete="email"
          />
          <div className="flex w-full gap-4">
            <SelectField
              label="Select Role"
              required
              options={roleOptions}
              name="role"
              value={userData.role}
              onChange={handleSelectChange}
              error={errors.role}
            />
            <DatePickerField
              id="dob"
              label="Date of Birth"
              required
              value={userData.dob}
              onChange={handleDateChange}
              error={errors.dob}
            />
          </div>
          <div className="rounded-sm border border-app-border p-2 text-app-text-muted">
            <div className="flex items-center gap-2 text-sm">
              <InfoOutlinedIcon fontSize="small" />
              A password will be generated as FirstnameLastname@DOBYear.
            </div>
            <p className="ml-7 text-[12px]">Example: GopiNadh@1997</p>
          </div>
        </div>
      </APPModal>
    </div>
  )
}

export default CreateUser
