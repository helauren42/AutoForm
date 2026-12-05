export const TITLES = ["Mr", "Ms", "Mrs", "Mx", "Dr"] as const;
export type Title = (typeof TITLES)[number];

export const GENDERS = ["Male", "Female", "Non-binary", "Prefer not to say"] as const;
export type Gender = (typeof GENDERS)[number];

/** Saved under the "profile" key in chrome.storage.local. Empty text fields are "", unselected dropdowns are absent. */
export interface Profile {
  title?: Title;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  gender?: Gender;
  email: string;
  /** e.g. "+33" */
  phoneCode: string;
  /** without the country code */
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  jobTitle: string;
  linkedin: string;
  github: string;
  website: string;
}
