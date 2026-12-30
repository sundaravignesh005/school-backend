const crypto = require('crypto');

class IdGeneratorUtil {
  /**
   * Generate Student ID in format: SCH-{YEAR}-{SEQUENCE}
   * Example: SCH-2026-0001
   */
  static async generateStudentId(admissionDate = new Date()) {
    const year = admissionDate.getFullYear();
    const sequence = crypto.randomInt(1, 9999).toString().padStart(4, '0');
    const prefix = process.env.STUDENT_ID_PREFIX || 'SCH';
    
    return `${prefix}-${year}-${sequence}`;
  }

  /**
   * Generate Receipt Number in format: REC-{YEAR}-{MONTH}-{SEQUENCE}
   * Example: REC-2026-01-00123
   */
  static async generateReceiptNumber() {
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const sequence = crypto.randomInt(1, 99999).toString().padStart(5, '0');
    
    return `REC-${year}-${month}-${sequence}`;
  }

  /**
   * Generate Application Number in format: APP-{YEAR}-{SEQUENCE}
   * Example: APP-2026-00123
   */
  static async generateApplicationNumber() {
    const year = new Date().getFullYear();
    const sequence = crypto.randomInt(1, 99999).toString().padStart(5, '0');
    
    return `APP-${year}-${sequence}`;
  }

  /**
   * Generate Staff ID in format: STF-{YEAR}-{SEQUENCE}
   * Example: STF-2026-0012
   */
  static async generateStaffId() {
    const year = new Date().getFullYear();
    const sequence = crypto.randomInt(1, 9999).toString().padStart(4, '0');
    
    return `STF-${year}-${sequence}`;
  }

  /**
   * Generate Hall Ticket Number in format: HT-{EXAM_CODE}-{SEQUENCE}
   * Example: HT-TERM1-2026-00123
   */
  static async generateHallTicketNumber(examCode) {
    const sequence = crypto.randomInt(1, 99999).toString().padStart(5, '0');
    
    return `HT-${examCode}-${sequence}`;
  }
}

module.exports = IdGeneratorUtil;
