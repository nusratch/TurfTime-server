export const AREAS = ["Mirpur", "Uttara", "Bashundhara", "Dhanmondi", "Mohammadpur", "Banani"];
export const SIZES = ["5-a-side", "6-a-side", "7-a-side"];

export const FIRST_HOUR = 6;
export const LAST_HOUR = 23;

export const TURF_PHOTOS = ["01", "02", "03", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14"].map(
  (number) => `/turfs/turf-${number}.jpg`
);

export const ROLES = ["player", "owner", "admin"];

// Roles a visitor may pick at sign up. Admin is left out on purpose.
export const SIGNUP_ROLES = ["player", "owner"];

export const STATUSES = ["Pending", "Paid", "Approved", "Completed", "Cancelled"];

export const PENDING_HOLD_MINUTES = 15;

export const MAX_UNPAID_HOLDS = 3;

export const MAX_DAYS_AHEAD = 30;
