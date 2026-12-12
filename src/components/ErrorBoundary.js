import React from 'react';
import { motion } from 'framer-motion';
import './ErrorBoundary.css';

/**
 * The last line of defence for errors nobody planned for.
 *
 * App.js wraps the whole app in this component. If any screen throws an
 * error while it is being drawn, React would normally remove everything and
 * leave a blank white page. Here the error is caught instead, and the user
 * sees a short apology with a Reload button, in Arabic or English.
 *
 * It has to be a class, because React only offers these two error methods
 * to class components.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  // Called by React as soon as a screen below this one throws. Setting
  // hasError makes render() show the apology instead of the broken screen.
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  // Called after the apology is on screen. The details go to the console so
  // the fault can be found later. They are not shown to a child.
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({
      error,
      errorInfo
    });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    // Reloading starts the app again from the data saved in LocalStorage,
    // so progress and points are not lost
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const { language = 'en' } = this.props;

      const translations = {
        en: {
          title: 'Oops! Something went wrong',
          message: "We're sorry for the inconvenience. The application encountered an unexpected error.",
          details: 'Error Details',
          reload: 'Reload Page',
          home: 'Go to Home',
          report: 'Report Issue'
        },
        ar: {
          title: 'عذراً! حدث خطأ ما',
          message: 'نعتذر عن الإزعاج. واجه التطبيق خطأً غير متوقع.',
          details: 'تفاصيل الخطأ',
          reload: 'إعادة تحميل الصفحة',
          home: 'العودة للرئيسية',
          report: 'الإبلاغ عن المشكلة'
        }
      };

      const t = translations[language] || translations.en;

      return (
        <div className="error-boundary-container" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <motion.div
            className="error-boundary-content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="error-icon">⚠️</div>
            <h1 className="error-title">{t.title}</h1>
            <p className="error-message">{t.message}</p>

            <div className="error-actions">
              <button className="error-btn primary-btn" onClick={this.handleReset}>
                🔄 {t.reload}
              </button>
              <button className="error-btn secondary-btn" onClick={() => window.location.href = '/'}>
                🏠 {t.home}
              </button>
            </div>

            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details className="error-details">
                <summary>{t.details}</summary>
                <div className="error-details-content">
                  <pre>{this.state.error.toString()}</pre>
                  <pre>{this.state.errorInfo?.componentStack}</pre>
                </div>
              </details>
            )}
          </motion.div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
