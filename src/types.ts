export type Title = "Mr" | "Ms" | "Mrs" | "Mx" | "Dr";

export type Gender = "Male" | "Female" | "Non-binary" | "Prefer not to say";

/** Saved under the "profile" key in chrome.storage.local. Empty fields are "". */
export interface Profile {
  title: Title;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  gender: Gender;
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
