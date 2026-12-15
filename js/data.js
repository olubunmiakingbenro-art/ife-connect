// OAU faculties and departments. Edit freely: the Learn dropdowns and the admin upload form use this list.
export const FACULTIES = [
  ['Administration', ['Accounting', 'Business Administration', 'Local Government Studies', 'Public Administration']],
  ['Agriculture', ['Agricultural Economics', 'Agricultural Extension and Rural Development', 'Agronomy', 'Animal Science', 'Crop Production and Protection', 'Soil Science and Land Resources Management']],
  ['Arts', ['Archaeology and Anthropology', 'Dramatic Arts', 'English Language', 'Foreign Languages', 'History', 'Linguistics and African Languages', 'Music', 'Religious Studies']],
  ['Basic Medical Sciences', ['Anatomy', 'Biochemistry and Molecular Biology', 'Medical Rehabilitation', 'Nursing Science', 'Physiology']],
  ['Clinical Sciences', ['Medicine and Surgery']],
  ['Dentistry', ['Dentistry']],
  ['Education', ['Arts and Social Sciences Education', 'Curriculum Studies and Educational Technology', 'Educational Foundations and Counselling', 'Educational Management', 'Physical and Health Education', 'Science and Technology Education']],
  ['Environmental Design and Management', ['Architecture', 'Building', 'Estate Management', 'Quantity Surveying', 'Urban and Regional Planning']],
  ['Law', ['Law']],
  ['Pharmacy', ['Pharmacy']],
  ['Science', ['Botany', 'Chemistry', 'Geology', 'Mathematics', 'Microbiology', 'Physics and Engineering Physics', 'Zoology']],
  ['Social Sciences', ['Demography and Social Statistics', 'Economics', 'Geography', 'International Relations', 'Political Science', 'Psychology', 'Sociology and Anthropology']],
  ['Technology', ['Agricultural and Environmental Engineering', 'Chemical Engineering', 'Civil Engineering', 'Computer Science and Engineering', 'Electronic and Electrical Engineering', 'Food Science and Technology', 'Materials Science and Engineering', 'Mechanical Engineering']],
];
export const LEVELS = ['100', '200', '300', '400', '500', '600', '700', '800'];
export const GENERAL = 'General (all departments)';
export const deptOptions = (sel = '', withGeneral = false) =>
  (withGeneral ? `<option value="${GENERAL}" ${sel === GENERAL ? 'selected' : ''}>${GENERAL}</option>` : '') +
  FACULTIES.map(([f, d]) => `<optgroup label="${f}">${d.map((x) => `<option ${x === sel ? 'selected' : ''}>${x}</option>`).join('')}</optgroup>`).join('');
export const levelOptions = (sel = '') => LEVELS.map((l) => `<option ${l === sel ? 'selected' : ''}>${l}</option>`).join('');
