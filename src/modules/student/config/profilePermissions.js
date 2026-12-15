// Which parts of the profile the student may change.
// false = filled by the admin at admission, read-only for the student.
// Change a value here and the Profile page follows it.

export const PROFILE_EDITABLE = {
  personal: false,
  education: false,
  contact: false,
  photo: true,
  documents: true,
};

// Sections a student can ask the admin to correct.
export const CORRECTION_SECTIONS = [
  "Personal information",
  "Educational details",
  "Contact information",
];
