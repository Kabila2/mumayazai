import React from 'react';
import { motion } from 'framer-motion';
import { CircleAlert, RotateCw, Home } from 'lucide-react';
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

  // Back to the home page without a reload. The whole app below this
  // boundary was thrown away by the error, so rendering it again starts it
  // fresh on its first screen (home). It used to set location to '/', which
  // in a one-page app is just a slower reload.
  handleHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  componentDidUpdate(prevProps, prevState) {
    // Move focus to the heading when the fallback appears, so keyboard and
    // screen-reader users land on the explanation, not on a removed element.
    if (this.state.hasError && !prevState.hasError) {
      this.titleRef?.focus();
    }
  }

  render() {
    if (this.state.hasError) {
      const { language = 'en' } = this.props;

      const translations = {
        en: {
          title: 'Something went wrong',
          message: 'This screen stopped working. Your progress and points are saved, so reloading is safe.',
          details: 'Error details',
          reload: 'Reload page',
          home: 'Go to home'
        },
        ar: {
          title: 'حدث خطأ ما',
          message: 'توقفت هذه الشاشة عن العمل. تقدّمك ونقاطك محفوظة، لذا يمكنك إعادة التحميل بأمان.',
          details: 'تفاصيل الخطأ',
          reload: 'إعادة تحميل الصفحة',
          home: 'العودة للرئيسية'
        }
      };

      const t = translations[language] || translations.en;

      return (
        <div
          className="error-boundary-container"
          role="alert"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          lang={language === 'ar' ? 'ar' : 'en'}
        >
          <motion.div
            className="error-boundary-content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="error-icon" aria-hidden="true"><CircleAlert size={24} strokeWidth={1.75} /></div>
            <h1
              className="error-title"
              tabIndex={-1}
              ref={(el) => { this.titleRef = el; }}
            >
              {t.title}
            </h1>
            <p className="error-message">{t.message}</p>

            <div className="error-actions">
              <button type="button" className="error-btn primary-btn" onClick={this.handleReset}>
                <RotateCw size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.reload}
              </button>
              <button type="button" className="error-btn secondary-btn" onClick={this.handleHome}>
                <Home size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.home}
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
