import React, { useState } from "react";
import {
  FormControl,
  FormHelperText,
  MenuItem,
  Select as SelectField,
} from "@mui/material";
import type { SelectProps } from "./select.types";


const Select = ({
  label,
  value,
  options,
  onChange,
  error,
  name,
  disabled = false,
  required = false,
  placeholder = "Select an option",
  autoOpen = false,
}: SelectProps) => {
  const [open, setOpen] = useState(autoOpen);
  const hasCurrentValue =
    value !== undefined &&
    value !== "" &&
    !options.some((option) => String(option.value) === String(value));

  return (
    <div className="flex flex-col gap-1 w-full">
      {label && (
        <label htmlFor={name} className="text-sm font-medium text-app-text">
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </label>
      )}

      <FormControl fullWidth size={"small"}>
        <SelectField
          id={name}
          name={name}
          value={value}
          disabled={disabled}
          onChange={onChange}
          open={autoOpen ? open : undefined}
          onOpen={autoOpen ? () => setOpen(true) : undefined}
          onClose={autoOpen ? () => setOpen(false) : undefined}
          displayEmpty
          sx={{
            borderRadius: "4px",
            fontSize: "0.875rem",
            color: "var(--app-text)",
            backgroundColor: "var(--app-surface)",
            "& .MuiOutlinedInput-notchedOutline": {
              borderColor: "var(--app-border)",
            },
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: "var(--app-border-strong)",
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: "var(--app-primary-500)",
            },
            "& .MuiSelect-icon": {
              color: "var(--app-text-muted)",
            },
            "& .MuiSelect-select": {
              py: 1.20,
            },
          }}
          renderValue={(selected) => {
            if (!selected) {
              return (
                <span className="text-app-text-muted">
                  {placeholder}
                </span>
              );
            }

            const selectedOption = options.find(
              (option) => String(option.value) === String(selected)
            );

            return selectedOption?.label ?? selected;
          }}
          MenuProps={{
            slotProps: {
              paper: {
                sx: {
                  backgroundColor: "var(--app-surface)",
                  color: "var(--app-text)",
                  border: "1px solid var(--app-border)",
                },
              },
            },
          }}
        >
          {hasCurrentValue && (
            <MenuItem value={value} disabled>
              {String(value)}
            </MenuItem>
          )}
          {options?.length > 0 ?  options?.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          )) : 
           <MenuItem key="" value="" disabled>
              {"No Options"}
            </MenuItem>
          }
        </SelectField>
      </FormControl>

      {error ? (
        <FormHelperText sx={{ color: "var(--app-error)" }}>
          {error}
        </FormHelperText>
      ) : null}
    </div>
  );
};

export default Select;
