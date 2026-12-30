/**
 * Money utility functions for handling currency in paise (integer)
 * Always store money as integer paise to avoid floating point errors
 * Example: ₹100.50 = 10050 paise
 */

class MoneyUtil {
  /**
   * Convert rupees to paise
   * @param rupees Amount in rupees (can be decimal)
   * @returns Amount in paise (integer)
   */
  static rupeesToPaise(rupees) {
    return Math.round(rupees * 100);
  }

  /**
   * Convert paise to rupees
   * @param paise Amount in paise (integer)
   * @returns Amount in rupees (decimal)
   */
  static paiseToRupees(paise) {
    return paise / 100;
  }

  /**
   * Format paise as rupees string
   * @param paise Amount in paise
   * @returns Formatted string like "₹100.50"
   */
  static formatPaise(paise) {
    const rupees = MoneyUtil.paiseToRupees(paise);
    return `₹${rupees.toFixed(2)}`;
  }

  /**
   * Add two amounts in paise
   */
  static add(paise1, paise2) {
    return paise1 + paise2;
  }

  /**
   * Subtract two amounts in paise
   */
  static subtract(paise1, paise2) {
    return paise1 - paise2;
  }
}

module.exports = MoneyUtil;
