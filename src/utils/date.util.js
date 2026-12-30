/**
 * Date utility functions
 */

class DateUtil {
  /**
   * Get current academic year based on date
   * Academic year runs from July to June
   */
  static getCurrentAcademicYear() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // 0-indexed

    if (month >= 7) {
      return `${year}-${year + 1}`;
    } else {
      return `${year - 1}-${year}`;
    }
  }

  /**
   * Get year from date for student ID generation
   */
  static getYearForStudentId(date) {
    return date.getFullYear();
  }

  /**
   * Calculate difference in days between two dates
   */
  static daysBetween(date1, date2) {
    const ms = Math.abs(date2.getTime() - date1.getTime());
    return Math.floor(ms / (1000 * 60 * 60 * 24));
  }

  /**
   * Check if date is within range
   */
  static isDateInRange(date, start, end) {
    return date >= start && date <= end;
  }

  /**
   * Format date to YYYY-MM-DD
   */
  static formatDate(date) {
    return date.toISOString().split('T')[0];
  }
}

module.exports = DateUtil;
