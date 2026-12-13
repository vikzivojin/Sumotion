import { useNavigate } from "react-router-dom";
import "./PrivacyPolicyPage.css";

const LAST_UPDATED = "December 12, 2026";
const CONTACT_EMAIL = "sumotion.puzzles@gmail.com";

/** Standard privacy policy page, linked from the homepage options menu. */
export function PrivacyPolicyPage() {
  const navigate = useNavigate();

  return (
    <div className="privacy-page">
      <div className="privacy-page__content">
        <h1>Privacy Policy</h1>
        <p className="privacy-page__updated">Last updated: {LAST_UPDATED}</p>

        <p>
          This Privacy Policy explains what information Sumotion ("we,"
          "us") collects when you use this website, how it's used, and the
          choices you have. By using Sumotion, you agree to the practices
          described here.
        </p>

        <h2>Information we collect</h2>
        <p>
          <strong>Account information.</strong> If you choose to sign in
          with Google, we receive basic profile information from your
          Google account, such as your name and a unique account
          identifier. We use this to save your progress to your account
          and to display a name on leaderboards.
        </p>
        <p>
          <strong>Gameplay data.</strong> We store your puzzle progress,
          level, rank, and completion times. If you're signed in, this
          data is stored in our database (Google Firebase/Firestore) tied
          to your account. If you're not signed in, your progress itself
          stays only in your browser's local storage, but we do record,
          without any name or other identifying information, that a
          puzzle was completed on a given day and the level you've
          reached in each puzzle type. This uses a random id generated
          for your browser, carries no personal information, and is used
          only in aggregate — for example, to see how many people are
          playing and to know when we need to prepare more puzzle
          content — never to build a profile of you.
        </p>
        <p>
          <strong>Leaderboard data.</strong> If you submit a daily puzzle
          time, your displayed name and completion time are stored and
          shown publicly on that day's leaderboard.
        </p>
        <p>
          <strong>Analytics.</strong> We use Google Analytics to understand
          how visitors use the site — for example, which pages are viewed
          and roughly how much time is spent on them. Google Analytics may
          use cookies and similar technologies to collect this
          information. This data is aggregated and is not used by us to
          identify you personally.
        </p>

        <h2>How we use information</h2>
        <ul>
          <li>To save and restore your puzzle progress across devices</li>
          <li>To display ranks and leaderboards</li>
          <li>To understand and improve how the site is used</li>
          <li>To maintain the security and proper functioning of the site</li>
        </ul>
        <p>We do not sell your personal information.</p>

        <h2>Cookies and local storage</h2>
        <p>
          Sumotion uses your browser's local storage to keep track of your
          puzzle progress and preferences on this device. Google
          Analytics and Google Sign-In may also set their own cookies.
          You can clear your browser's local storage and cookies at any
          time through your browser settings, and you can clear your
          in-game progress at any time using "Clear All Progress" in the
          options menu.
        </p>

        <h2>Third-party services</h2>
        <p>
          We use the following third-party services, which have their own
          privacy policies governing how they handle data:
        </p>
        <ul>
          <li>Google Firebase (authentication and data storage)</li>
          <li>Google Analytics (site usage analytics)</li>
        </ul>

        <h2>Children's privacy</h2>
        <p>
          Sumotion is not directed at children under 13, and we do not
          knowingly collect personal information from children under 13.
        </p>

        <h2>Your choices</h2>
        <p>
          You can use Sumotion without signing in, in which case no
          account information is collected. You can sign out, clear your
          local progress, or contact us to request that account data tied
          to you be deleted.
        </p>

        <h2>Changes to this policy</h2>
        <p>
          We may update this Privacy Policy from time to time. Changes
          will be posted on this page with an updated "Last updated"
          date.
        </p>

        <h2>Contact us</h2>
        <p>
          If you have questions about this Privacy Policy, you can reach
          us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>

        <button
          type="button"
          className="privacy-page__back"
          onClick={() => navigate("/")}
        >
          ← Back to home
        </button>
      </div>
    </div>
  );
}
