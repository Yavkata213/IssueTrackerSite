// Section keys are 2 to 5 capital letters. The URL is case-insensitive, so lower case
// is accepted here and upper-cased when the section is looked up.
const SECTION_KEY_PATTERN = /^[A-Za-z]{2,5}$/;

/** Checks a section key taken from the URL before it is used for anything. */
export function isValidSectionKey(value: string): boolean {
  return SECTION_KEY_PATTERN.test(value);
}

/** An issue id such as IT-152: the section key and the number. Group 1 is the key, group 2 the number. */
export const ISSUE_KEY_PATTERN = /^([A-Za-z]{2,5})-(\d{1,9})$/;
