// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./SimpleVendorRegistry.sol";

contract StandaloneBookingEscrow {
    enum State { None, Funded, Confirmed, CheckedIn, Disputed, Closed }
    struct Stay { address guest; address vendor; uint256 amount; uint64 deadline; State state; }
    SimpleVendorRegistry public immutable registry;
    address public immutable arbiter = msg.sender;
    mapping(bytes32 => Stay) public stays;
    mapping(address => bytes32[]) public history;
    mapping(address => uint256) public credit;
    event Transition(bytes32 indexed id, State state, address guest, address vendor, uint256 amount);
    event Settlement(bytes32 indexed id, uint256 refund, uint256 payout);
    event Withdrawal(address indexed owner, uint256 amount);

    constructor(SimpleVendorRegistry directory) {
        require(directory.reviewer() == msg.sender);
        registry = directory;
    }

    function fund(bytes32 id, address vendor, uint64 deadline) external payable {
        require(id != 0 && stays[id].state == State.None && msg.value > 0 && deadline > block.timestamp);
        require(msg.sender != vendor && msg.sender != arbiter && registry.active(vendor));
        stays[id] = Stay(msg.sender, vendor, msg.value, deadline, State.Funded);
        history[msg.sender].push(id);
        history[vendor].push(id);
        emit Transition(id, State.Funded, msg.sender, vendor, msg.value);
    }

    function advance(bytes32 id, State next) external {
        Stay storage s = stays[id];
        if (next == State.Confirmed) {
            require(msg.sender == s.vendor && registry.active(s.vendor) && s.state == State.Funded);
        } else if (next == State.CheckedIn) {
            require(msg.sender == s.guest && s.state == State.Confirmed && registry.active(s.vendor));
        } else {
            require(next == State.Disputed && (msg.sender == s.guest || msg.sender == s.vendor));
            require(s.state == State.Confirmed || s.state == State.CheckedIn);
        }
        require(block.timestamp < s.deadline);
        s.state = next;
        emit Transition(id, next, s.guest, s.vendor, s.amount);
    }

    function cancel(bytes32 id) external {
        Stay storage s = stays[id];
        require(s.state == State.Funded || s.state == State.Confirmed);
        bool expired = block.timestamp >= s.deadline;
        require(msg.sender == s.guest || expired);
        uint256 penalty = !expired && s.state == State.Confirmed && registry.active(s.vendor) ? s.amount / 10 : 0;
        settle(id, s, penalty);
    }

    function release(bytes32 id) external {
        Stay storage s = stays[id];
        require(s.state == State.CheckedIn && (msg.sender == s.guest || block.timestamp >= s.deadline));
        settle(id, s, s.amount);
    }

    function resolve(bytes32 id, uint256 payout) external {
        Stay storage s = stays[id];
        require(msg.sender == arbiter && (s.state == State.Disputed ||
            (s.state == State.CheckedIn && !registry.active(s.vendor) && payout == 0)));
        settle(id, s, payout);
    }

    function settle(bytes32 id, Stay storage s, uint256 payout) private {
        require(payout <= s.amount && (payout == 0 || registry.active(s.vendor)));
        s.state = State.Closed;
        credit[s.guest] += s.amount - payout;
        credit[s.vendor] += payout;
        emit Transition(id, s.state, s.guest, s.vendor, s.amount);
        emit Settlement(id, s.amount - payout, payout);
    }

    function withdraw() external {
        uint256 amount = credit[msg.sender];
        require(amount != 0);
        credit[msg.sender] = 0;
        (bool ok,) = msg.sender.call{value: amount}("");
        require(ok);
        emit Withdrawal(msg.sender, amount);
    }
}
