
import type { Dayjs } from "dayjs";
export interface DatePickerProps {
    label? : string;
    value :  Dayjs | null;
    onChange : (value : Dayjs | null) => void;
    minDate?: Dayjs;
    maxDate?: Dayjs;
    required?  : boolean;
    disabled? : boolean;
    error? : string;
    name? : string;
    id?: string;
};
